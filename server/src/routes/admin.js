import { Router } from 'express';
import { findMarket } from '../data/places.js';
import { HttpError } from '../lib/httpError.js';
import { requireAdmin } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { PriceReport } from '../models/PriceReport.js';
import { Trip } from '../models/Trip.js';
import { User } from '../models/User.js';
import { ACTIONS, logActivity } from '../services/activity.js';
import { emailReady } from '../services/email.js';
import { cancelTrip, populateTrip, presentTrip, usersWithTrips } from '../services/trips.js';
import { adminListSchema, adminLogSchema, blockSchema } from './schemas.js';

const router = Router();
const PAGE_SIZE = 25;

router.use(requireAdmin);

async function getPage(model, filter, sort, page, prepare = (query) => query) {
  const [items, total] = await Promise.all([
    prepare(model.find(filter).sort(sort).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)),
    model.countDocuments(filter),
  ]);
  return { items, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total };
}

// Typed text is matched as it is, never as a pattern.
const contains = (text) => ({ $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });

router.get('/overview', async (_req, res) => {
  const [farmers, blocked, openTrips, allTrips, prices, carried] = await Promise.all([
    User.countDocuments({ role: 'farmer' }),
    User.countDocuments({ blocked: true }),
    Trip.countDocuments({ status: 'open', departAt: { $gt: new Date() } }),
    Trip.countDocuments(),
    PriceReport.countDocuments(),
    Trip.aggregate([{ $match: { status: 'open' } }, { $group: { _id: null, kg: { $sum: '$bookedKg' } } }]),
  ]);
  res.json({
    counts: { farmers, blocked, openTrips, allTrips, prices, bookedKg: carried[0]?.kg ?? 0 },
    setup: { email: emailReady(), google: Boolean(process.env.GOOGLE_CLIENT_ID) },
    actions: ACTIONS,
  });
});

router.get('/users', validateQuery(adminListSchema), async (req, res) => {
  const { page, search } = req.filters;
  const filter = search ? { $or: ['name', 'phone', 'email'].map((field) => ({ [field]: contains(search) })) } : {};
  const { items, ...rest } = await getPage(User, filter, { createdAt: -1 }, page);
  const withTrips = await usersWithTrips(items.map((u) => u._id));
  res.json({
    ...rest,
    items: items.map((u) => ({
      ...u.toPublic(),
      blocked: u.blocked,
      sample: u.sample,
      createdAt: u.createdAt,
      hasTrips: withTrips.has(u.id),
    })),
  });
});

router.patch('/users/:id', validateBody(blockSchema), async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'That user was not found.');
  if (user.role === 'admin') throw new HttpError(409, 'An admin account cannot be blocked.');
  user.blocked = req.body.blocked;
  await user.save();
  await logActivity(user.blocked ? 'blocked user' : 'unblocked user', req.user, user.name);
  res.json({ id: user.id, blocked: user.blocked });
});

router.delete('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'That user was not found.');
  if (user.role === 'admin') throw new HttpError(409, 'An admin account cannot be deleted.');
  if (user.sample) throw new HttpError(409, 'A sample account cannot be deleted.');

  // Blocked before looking for trips, so that they cannot book one in between.
  await User.updateOne({ _id: user._id }, { blocked: true });
  if ((await usersWithTrips([user._id])).size) {
    await User.updateOne({ _id: user._id }, { blocked: user.blocked });
    throw new HttpError(409, 'This user has been on a trip, so they cannot be deleted. Block them instead.');
  }
  const { deletedCount } = await User.deleteOne({ _id: user._id });
  if (deletedCount) await logActivity('deleted user', req.user, user.name);
  res.status(204).end();
});

router.get('/trips',validateQuery(adminListSchema), async (req, res) => {
  const { items, ...rest } = await getPage(Trip, {}, { createdAt: -1 }, req.filters.page, populateTrip);
  res.json({ ...rest, items: items.map((trip) => presentTrip(trip, req.user)) });
});

router.post('/trips/:id/cancel', async (req, res) => {
  const trip = await populateTrip(Trip.findById(req.params.id));
  if (!trip) throw new HttpError(404, 'That trip was not found.');
  if (trip.departAt <= new Date()) throw new HttpError(409, 'This lorry has already left.');
  await cancelTrip(trip, req.user);
  res.json({ id: trip.id, status: 'cancelled' });
});

router.get('/prices', validateQuery(adminListSchema), async (req, res) => {
  const { items, ...rest } = await getPage(PriceReport, {}, { createdAt: -1 }, req.filters.page, (query) =>
    query.populate('reporter', 'name'));
  res.json({
    ...rest,
    items: items.map((p) => ({
      id: p.id,
      crop: p.crop,
      market: findMarket(p.market)?.name ?? p.market,
      rupeesPerKg: p.rupeesPerKg,
      soldOn: p.soldOn,
      reporter: p.reporter?.name ?? 'A farmer',
      sample: p.sample,
    })),
  });
});

router.delete('/prices/:id', async (req, res) => {
  const price = await PriceReport.findByIdAndDelete(req.params.id);
  if (!price) throw new HttpError(404, 'That price was not found.');
  await logActivity('deleted price', req.user, `${price.crop} at ${findMarket(price.market)?.name}: Rs ${price.rupeesPerKg} a kg`);
  res.status(204).end();
});

router.get('/logs', validateQuery(adminLogSchema), async (req, res) => {
  const { page, action } = req.filters;
  const { items, ...rest } = await getPage(ActivityLog, action ? { action } : {}, { at: -1, _id: -1 }, page);
  res.json({
    ...rest,
    items: items.map((l) => ({ id: l.id, action: l.action, userName: l.userName, detail: l.detail, at: l.at })),
  });
});

export default router;
