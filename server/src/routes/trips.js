import { Router } from 'express';
import { findMarket } from '../data/places.js';
import { HttpError } from '../lib/httpError.js';
import { splitHire } from '../lib/money.js';
import { requireUser } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { Trip } from '../models/Trip.js';
import { logActivity } from '../services/activity.js';
import { getPlace, placeOf } from '../services/places.js';
import { emailPayDriver, emailTripArranged, emailTripJoined, emailTripLeft, tripName } from '../services/tripEmails.js';
import { cancelTrip, loadsNear, populateTrip, presentTrip, sharesFinal, someonePaid } from '../services/trips.js';
import { rainForTrip } from '../services/weather.js';
import { driverSchema, loadSchema, paidSchema, tripFilterSchema, tripSchema } from './schemas.js';

const router = Router();

async function getTrip(id) {
  const trip = await populateTrip(Trip.findById(id));
  if (!trip) throw new HttpError(404, 'That trip was not found.');
  return trip;
}

async function getOwnTrip(req) {
  const trip = await getTrip(req.params.id);
  if (!trip.owner._id.equals(req.user._id)) {
    throw new HttpError(403, 'Only the farmer who arranged the lorry can do this.');
  }
  if (trip.status !== 'open') throw new HttpError(409, 'This trip was cancelled.');
  return trip;
}

const sendTrip = async (req, res) => res.json({ trip: presentTrip(await getTrip(req.params.id), req.user) });

router.get('/', validateQuery(tripFilterSchema), async (req, res) => {
  const { mine, from, market } = req.filters;
  const filter = { ...(market && { market }), ...(from && loadsNear(await getPlace(from, 'from'))) };
  if (mine) {
    if (!req.user) throw new HttpError(401, 'Sign in to see your trips.');
    filter['loads.farmer'] = req.user._id;
  } else {
    filter.status = 'open';
    filter.closedAt = null;
    filter.departAt = { $gt: new Date() };
  }
  const trips = await populateTrip(Trip.find(filter).sort({ departAt: mine ? -1 : 1 }).limit(60));
  res.json({ trips: trips.map((trip) => presentTrip(trip, req.user)) });
});

router.post('/', requireUser, validateBody(tripSchema), async (req, res) => {
  const { load, ...details } = req.body;
  const created = await Trip.create({
    ...details,
    origin: await getPlace(details.from, 'from'),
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
      ? await rainForTrip(placeOf(trip.origin, trip.from), findMarket(trip.market), trip.departAt)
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
      closedAt: null,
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
    if (trip.closedAt) throw new HttpError(409, 'Bookings for this lorry are closed.');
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
  if (trip.closedAt) throw new HttpError(409, 'Bookings are closed. Call the farmer who arranged the lorry.');
  const load = trip.loads.find((l) => l.farmer._id.equals(req.user._id));
  if (!load) throw new HttpError(404, 'You have no load on this lorry.');

  // Matching on the load id means a double click cannot give the space back twice.
  const { modifiedCount } = await Trip.updateOne(
    { _id: trip._id, closedAt: null, 'loads._id': load._id },
    { $pull: { loads: { _id: load._id } }, $inc: { bookedKg: -load.kg } },
  );
  if (modifiedCount) {
    await logActivity('left trip', req.user, tripName(trip));
    await emailTripLeft(trip, req.user, load);
  }
  res.json({ trip: presentTrip(await getTrip(trip._id), req.user) });
});

router.post('/:id/cancel', requireUser, async (req, res) => {
  const trip = await getOwnTrip(req);
  if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
  await cancelTrip(trip, req.user);
  await sendTrip(req, res);
});

router.put('/:id/driver', requireUser, validateBody(driverSchema), async (req, res) => {
  const trip = await getOwnTrip(req);
  // Changing where money goes after someone has paid would hide who was paid.
  const { matchedCount } = await Trip.updateOne(
    { _id: trip._id, $nor: [someonePaid] },
    { $set: { driver: req.body } },
  );
  if (!matchedCount) throw new HttpError(409, 'A farmer has already paid this driver, so the driver cannot be changed.');
  await logActivity('changed driver', req.user, `${tripName(trip)}: ${req.body.name}`);
  await sendTrip(req, res);
});

router.post('/:id/close', requireUser, async (req, res) => {
  const trip = await getOwnTrip(req);
  if (!trip.driver) throw new HttpError(409, 'Add the driver first, so that farmers know who to pay.');
  const { modifiedCount } = await Trip.updateOne({ _id: trip._id, closedAt: null }, { $set: { closedAt: new Date() } });
  if (modifiedCount) {
    await logActivity('closed bookings', req.user, tripName(trip));
    // Read again: a farmer may have joined just before bookings closed.
    await emailPayDriver(await getTrip(trip._id));
  }
  await sendTrip(req, res);
});

router.post('/:id/reopen', requireUser, async (req, res) => {
  const trip = await getOwnTrip(req);
  if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
  const { matchedCount } = await Trip.updateOne({ _id: trip._id, $nor: [someonePaid] }, { $set: { closedAt: null } });
  if (!matchedCount) throw new HttpError(409, 'A farmer has already paid, so shares can no longer change.');
  await logActivity('reopened bookings', req.user, tripName(trip));
  await sendTrip(req, res);
});

// The farmer says they paid the driver, or takes that back after a mistake.
router.post('/:id/loads/mine/paid', requireUser, validateBody(paidSchema), async (req, res) => {
  const trip = await getTrip(req.params.id);
  const index = trip.loads.findIndex((load) => load.farmer._id.equals(req.user._id));
  if (index < 0) throw new HttpError(404, 'You have no load on this lorry.');
  if (trip.status !== 'open') throw new HttpError(409, 'This trip was cancelled.');
  if (!sharesFinal(trip)) throw new HttpError(409, 'Your share can still change. Pay after bookings close.');

  const { paid } = req.body;
  const rupees = splitHire(trip.hireRupees, trip.loads)[index];
  const { modifiedCount } = await Trip.updateOne(
    {
      _id: trip._id,
      // Checked again here, in case bookings were reopened a moment ago.
      $or: [{ closedAt: { $ne: null } }, { departAt: { $lte: new Date() } }],
      loads: { $elemMatch: { _id: trip.loads[index]._id, 'payment.status': paid ? { $nin: ['sent', 'received'] } : 'sent' } },
    },
    { $set: { 'loads.$.payment': paid ? { status: 'sent', rupees, at: new Date() } : { status: 'due' } } },
  );
  if (modifiedCount) await logActivity(paid ? 'paid driver' : 'took back payment', req.user, `${tripName(trip)}: Rs ${rupees}`);
  await sendTrip(req, res);
});

router.post('/:id/loads/:loadId/received', requireUser, async (req, res) => {
  const trip = await getOwnTrip(req);
  const load = trip.loads.id(req.params.loadId);
  if (!load) throw new HttpError(404, 'That load was not found.');
  const { modifiedCount } = await Trip.updateOne(
    { _id: trip._id, loads: { $elemMatch: { _id: load._id, 'payment.status': 'sent' } } },
    { $set: { 'loads.$.payment.status': 'received' } },
  );
  if (!modifiedCount) throw new HttpError(409, 'This farmer has not said that they paid.');
  await logActivity('confirmed payment', req.user, `${tripName(trip)}: Rs ${load.payment.rupees} from ${load.farmer.name}`);
  await sendTrip(req, res);
});

export default router;
