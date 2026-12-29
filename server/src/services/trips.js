import { findMarket, findTown } from '../data/places.js';
import { splitHire } from '../lib/money.js';

export const populateTrip = (query) =>
  query.populate('owner', 'name phone').populate('loads.farmer', 'name phone');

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
