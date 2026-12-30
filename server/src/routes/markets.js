import { Router } from 'express';
import { CROPS, findMarket, MARKETS } from '../data/places.js';
import { indiaDay } from '../lib/dates.js';
import { HttpError } from '../lib/httpError.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { PriceReport } from '../models/PriceReport.js';
import { Trip } from '../models/Trip.js';
import { logActivity } from '../services/activity.js';
import { getPlace, placeName, searchPlaces } from '../services/places.js';
import { latestPrices } from '../services/prices.js';
import { distancesFrom, nearestMarkets } from '../services/roads.js';
import { compareSchema, cropFilterSchema, placeSearchSchema, priceSchema } from './schemas.js';

const router = Router();
const named = ({ id, name }) => ({ id, name });

router.get('/places', (_req, res) => {
  res.json({
    markets: MARKETS.map(({ id, name, state }) => ({ id, name, state })),
    crops: CROPS,
  });
});

router.get('/places/search', validateQuery(placeSearchSchema), async (req, res) => {
  res.json({ places: (await searchPlaces(req.filters.q)).map(placeName) });
});

// Distance and latest price for the nearest markets. The browser works out the money,
// so the farmer can change weight, hire or price without another request.
router.get('/compare', validateQuery(compareSchema), async (req, res) => {
  const place = await getPlace(req.filters.from, 'from');
  const markets = nearestMarkets(place);
  const [roads, prices] = await Promise.all([distancesFrom(place, markets), latestPrices(req.filters.crop)]);
  res.json({
    markets: markets.map((market) => ({
      id: market.id,
      name: market.name,
      state: market.state,
      road: roads.get(market.id),
      price: prices.get(market.id) ?? null,
    })),
  });
});

router.get('/prices', validateQuery(cropFilterSchema), async (req, res) => {
  const { crop } = req.filters;
  const [latest, recent] = await Promise.all([
    latestPrices(crop),
    PriceReport.find({ crop })
      .sort({ soldOn: -1, updatedAt: -1 })
      .limit(30)
      .populate('reporter', 'name'),
  ]);
  res.json({
    latest: [...latest].map(([id, price]) => ({ market: named(findMarket(id)), ...price })),
    reports: recent.map((r) => ({
      id: r.id,
      market: named(findMarket(r.market)),
      rupeesPerKg: r.rupeesPerKg,
      soldOn: r.soldOn,
      reporter: r.reporter?.name ?? 'A farmer',
      fromTrip: Boolean(r.trip),
      sample: r.sample,
    })),
  });
});

router.post('/prices', requireUser, validateBody(priceSchema), async (req, res) => {
  const { tripId, market, crop, rupeesPerKg, soldOn } = req.body;

  if (tripId) {
    const trip = await Trip.findOne({
      _id: tripId,
      market,
      status: 'open',
      loads: { $elemMatch: { farmer: req.user._id, crop } },
    });
    if (!trip) throw new HttpError(403, 'You had no load of this crop on that trip.');
    if (soldOn < indiaDay(trip.departAt) || trip.departAt > new Date()) {
      throw new HttpError(409, 'Add your price after the lorry has left.');
    }
  }

  await PriceReport.findOneAndUpdate(
    { reporter: req.user._id, market, crop, soldOn },
    { $set: { rupeesPerKg, ...(tripId && { trip: tripId }) } },
    { upsert: true },
  );
  await logActivity('added price', req.user, `${crop} at ${findMarket(market).name}: Rs ${rupeesPerKg} a kg`);
  res.status(201).json({ saved: true });
});

export default router;
