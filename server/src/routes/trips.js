import { Router } from 'express';
import { findMarket, findTown } from '../data/places.js';
import { HttpError } from '../lib/httpError.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { Trip } from '../models/Trip.js';
import { logActivity } from '../services/activity.js';
import { emailTripArranged, emailTripJoined, emailTripLeft, tripName } from '../services/tripEmails.js';
import { cancelTrip, populateTrip, presentTrip } from '../services/trips.js';
import { rainForTrip } from '../services/weather.js';
import { loadSchema, tripFilterSchema, tripSchema } from './schemas.js';

const router = Router();

async function getTrip(id) {
  const trip = await populateTrip(Trip.findById(id));
  if (!trip) throw new HttpError(404, 'That trip was not found.');
  return trip;
}

router.get('/', validateQuery(tripFilterSchema), async (req, res) => {
  const { mine, ...filter } = req.filters;
  if (mine) {
    if (!req.user) throw new HttpError(401, 'Sign in to see your trips.');
    filter['loads.farmer'] = req.user._id;
  } else {
    filter.status = 'open';
    filter.departAt = { $gt: new Date() };
  }
  const trips = await populateTrip(Trip.find(filter).sort({ departAt: mine ? -1 : 1 }).limit(60));
  res.json({ trips: trips.map((trip) => presentTrip(trip, req.user)) });
});

router.post('/', requireUser, validateBody(tripSchema), async (req, res) => {
  const { load, ...details } = req.body;
  const created = await Trip.create({
    ...details,
    owner: req.user._id,
    bookedKg: load.kg,
    loads: [{ ...load, farmer: req.user._id }],
  });
  const trip = await getTrip(created._id);
  await logActivity('arranged trip', req.user, tripName(trip));
  await emailTripArranged(trip);
  res.status(201).json({ trip: presentTrip(trip, req.user) });
});

router.get('/:id', async (req, res) => {
  res.json({ trip: presentTrip(await getTrip(req.params.id), req.user) });
});

router.get('/:id/rain', async (req, res) => {
  const trip = await getTrip(req.params.id);
  const rain =
    trip.departAt > new Date()
      ? await rainForTrip(findTown(trip.from), findMarket(trip.market), trip.departAt)
      : null;
  res.json({ rain });
});

router.post('/:id/loads', requireUser, validateBody(loadSchema), async (req, res) => {
  const { crop, kg } = req.body;

  // Checking for space and taking it happen in the same update. With a separate
  // read first, two farmers booking the last space together would both get it.
  const booked = await Trip.findOneAndUpdate(
    {
      _id: req.params.id,
      status: 'open',
      departAt: { $gt: new Date() },
      'loads.farmer': { $ne: req.user._id },
      $expr: { $lte: [{ $add: ['$bookedKg', kg] }, '$capacityKg'] },
    },
    { $push: { loads: { farmer: req.user._id, crop, kg } }, $inc: { bookedKg: kg } },
    { returnDocument: 'after' },
  );

  const trip = await getTrip(req.params.id);
  if (!booked) {
    if (trip.status !== 'open') throw new HttpError(409, 'This trip was cancelled.');
    if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
    if (trip.loads.some((load) => load.farmer._id.equals(req.user._id))) {
      throw new HttpError(409, 'You already have a load on this lorry.');
    }
    const left = trip.capacityKg - trip.bookedKg;
    const message = left > 0 ? `Only ${left} kg of space is left.` : 'This lorry is full.';
    throw new HttpError(409, message, { kg: message });
  }
  await logActivity('joined trip', req.user, `${tripName(trip)}, ${kg} kg of ${crop.toLowerCase()}`);
  await emailTripJoined(trip, req.user);
  res.status(201).json({ trip: presentTrip(trip, req.user) });
});

router.delete('/:id/loads/mine', requireUser, async (req, res) => {
  const trip = await getTrip(req.params.id);
  if (trip.owner._id.equals(req.user._id)) {
    throw new HttpError(409, 'You arranged this lorry. Cancel the trip instead.');
  }
  if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
  const load = trip.loads.find((l) => l.farmer._id.equals(req.user._id));
  if (!load) throw new HttpError(404, 'You have no load on this lorry.');

  // Matching on the load id means a double click cannot give the space back twice.
  const { modifiedCount } = await Trip.updateOne(
    { _id: trip._id, 'loads._id': load._id },
    { $pull: { loads: { _id: load._id } }, $inc: { bookedKg: -load.kg } },
  );
  if (modifiedCount) {
    await logActivity('left trip', req.user, tripName(trip));
    await emailTripLeft(trip, req.user, load);
  }
  res.json({ trip: presentTrip(await getTrip(trip._id), req.user) });
});

router.post('/:id/cancel', requireUser, async (req, res) => {
  const trip = await getTrip(req.params.id);
  if (!trip.owner._id.equals(req.user._id)) {
    throw new HttpError(403, 'Only the farmer who arranged the lorry can cancel it.');
  }
  if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
  await cancelTrip(trip, req.user);
  res.json({ trip: presentTrip(await getTrip(trip._id), req.user) });
});

export default router;
