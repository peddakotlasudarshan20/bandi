import { findMarket, findTown } from '../data/places.js';
import { splitHire } from '../lib/money.js';
import { Trip } from '../models/Trip.js';
import { logActivity } from './activity.js';
import { emailTripCancelled, tripName } from './tripEmails.js';

export const populateTrip = (query) =>
  query.populate('owner', 'name phone email sample').populate('loads.farmer', 'name phone email sample');

// Used by the farmer who arranged the lorry and by an admin.
export async function cancelTrip(trip, by) {
  const { modifiedCount } = await Trip.updateOne({ _id: trip._id, status: 'open' }, { $set: { status: 'cancelled' } });
  if (!modifiedCount) return;
  await logActivity('cancelled trip', by, tripName(trip));
  await emailTripCancelled(trip);
}

// Shapes a trip for one viewer. Phone numbers are only for people on the lorry.
export function presentTrip(trip, viewer) {
  const viewerId = viewer?.id;
  const isOwner = trip.owner._id.toString() === viewerId;
  const isAboard = trip.loads.some((load) => load.farmer._id.toString() === viewerId);
  const shares = splitHire(trip.hireRupees, trip.loads);

  return {
    id: trip.id,
    from: { id: trip.from, name: findTown(trip.from)?.name ?? trip.from },
    market: { id: trip.market, name: findMarket(trip.market)?.name ?? trip.market },
    pickup: trip.pickup,
    departAt: trip.departAt,
    departed: trip.departAt <= new Date(),
    capacityKg: trip.capacityKg,
    bookedKg: trip.bookedKg,
    hireRupees: trip.hireRupees,
    note: trip.note,
    status: trip.status,
    sample: trip.sample,
    owner: { name: trip.owner.name, phone: isAboard ? trip.owner.phone : undefined },
    isOwner,
    isAboard,
    loads: trip.loads.map((load, i) => ({
      id: load.id,
      name: load.farmer.name,
      phone: isAboard ? load.farmer.phone : undefined,
      crop: load.crop,
      kg: load.kg,
      shareRupees: shares[i],
      isMine: load.farmer._id.toString() === viewerId,
    })),
  };
}
