import { findMarket, TOWNS } from '../data/places.js';
import { boxAround, straightLineKm } from '../lib/geo.js';
import { HttpError } from '../lib/httpError.js';
import { splitHire } from '../lib/money.js';
import { Trip } from '../models/Trip.js';
import { logActivity } from './activity.js';
import { placeName, placeOf } from './places.js';
import { emailTripCancelled, tripName } from './tripEmails.js';

export const NEARBY_KM = 50;

export const populateTrip = (query) =>
  query.populate('owner', 'name phone email sample').populate('loads.farmer', 'name phone email sample');

// Trips that load within reach of a place. Older trips have no coordinates of their
// own, so they are matched through the short list of towns.
export function loadsNear(place) {
  const { lat, lon } = boxAround(place, NEARBY_KM);
  const towns = TOWNS.filter((town) => straightLineKm(town, place) <= NEARBY_KM).map((town) => town.id);
  return { $or: [{ 'origin.lat': lat, 'origin.lon': lon }, { origin: null, from: { $in: towns } }] };
}

// Nobody can join or leave any more, so what each farmer pays will not change.
export const sharesFinal = (trip) => Boolean(trip.closedAt) || trip.departAt <= new Date();
export const someonePaid = { loads: { $elemMatch: { 'payment.status': { $in: ['sent', 'received'] } } } };

// Which of these users have ever been on a trip. Past and cancelled trips count too,
// because showing them needs the people who were on them.
export async function usersWithTrips(ids) {
  const [owners, farmers] = await Promise.all([
    Trip.distinct('owner', { owner: { $in: ids } }),
    Trip.distinct('loads.farmer', { 'loads.farmer': { $in: ids } }),
  ]);
  const found = new Set([...owners, ...farmers].map(String));
  return new Set(ids.map(String).filter((id) => found.has(id)));
}

// Used by the farmer who arranged the lorry and by an admin.
export async function cancelTrip(trip, by) {
  const { modifiedCount } = await Trip.updateOne(
    { _id: trip._id, status: 'open', $nor: [someonePaid] },
    { $set: { status: 'cancelled' } },
  );
  if (!modifiedCount) {
    if (await Trip.exists({ _id: trip._id, status: 'open' })) {
      throw new HttpError(409, 'A farmer has already paid the driver. Settle the refund first, and ask them to take back their payment here.');
    }
    return;
  }
  await logActivity('cancelled trip', by, tripName(trip));
  await emailTripCancelled(trip);
}

// Shapes a trip for one viewer. Contact and payment details are only for people on the lorry.
export function presentTrip(trip, viewer) {
  const viewerId = viewer?.id;
  const isOwner = trip.owner._id.toString() === viewerId;
  const isAboard = trip.loads.some((load) => load.farmer._id.toString() === viewerId);
  const shares = splitHire(trip.hireRupees, trip.loads);
  const { driver } = trip;
  // Sample people do not exist, so their made-up numbers are never shown.
  const phoneOf = (person) => (isAboard && !person.sample ? person.phone : undefined);

  return {
    id: trip.id,
    from: placeName(placeOf(trip.origin, trip.from)),
    market: { id: trip.market, name: findMarket(trip.market)?.name ?? trip.market },
    pickup: trip.pickup,
    departAt: trip.departAt,
    departed: trip.departAt <= new Date(),
    closed: Boolean(trip.closedAt),
    sharesFinal: sharesFinal(trip),
    capacityKg: trip.capacityKg,
    bookedKg: trip.bookedKg,
    hireRupees: trip.hireRupees,
    note: trip.note,
    status: trip.status,
    sample: trip.sample,
    owner: { name: trip.owner.name, phone: phoneOf(trip.owner) },
    hasDriver: Boolean(driver),
    driver:
      isAboard && driver
        ? { name: driver.name, vehicle: driver.vehicle, upi: driver.upi, phone: trip.sample ? undefined : driver.phone }
        : undefined,
    isOwner,
    isAboard,
    loads: trip.loads.map((load, i) => ({
      id: load.id,
      name: load.farmer.name,
      phone: phoneOf(load.farmer),
      crop: load.crop,
      kg: load.kg,
      shareRupees: shares[i],
      payment: isAboard ? load.payment?.status ?? 'due' : undefined,
      isMine: load.farmer._id.toString() === viewerId,
    })),
  };
}
