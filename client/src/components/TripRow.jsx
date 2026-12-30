import { Link } from 'react-router-dom';
import { kg, perKg, rupees, tripDay, tripTime } from '../lib/format.js';
import { SampleTag } from './Status.jsx';

function spaceText(trip) {
  if (trip.status === 'cancelled') return 'Cancelled';
  if (trip.departed) return 'Left';
  if (trip.closed) return 'Bookings closed';
  const left = trip.capacityKg - trip.bookedKg;
  return left > 0 ? `${kg(left)} free` : 'Full';
}

export default function TripRow({ trip }) {
  const mine = trip.loads.find((load) => load.isMine);
  return (
    <li>
      <Link to={`/trips/${trip.id}`} className="trip-row">
        <span className="trip-when">
          <strong>{tripDay(trip.departAt)}</strong>
          <span>{tripTime(trip.departAt)}</span>
        </span>
        <span className="trip-where">
          <strong>{trip.from.name} to {trip.market.name}</strong>
          <span>{trip.pickup} {trip.sample && <SampleTag />}</span>
        </span>
        <span className="trip-space">
          <span className="fill" aria-hidden="true">
            <span style={{ width: `${(trip.bookedKg / trip.capacityKg) * 100}%` }} />
          </span>
          <span>{spaceText(trip)}</span>
        </span>
        <span className="trip-cost">
          {mine ? (
            <><strong>{rupees(mine.shareRupees)}</strong><span>your share now</span></>
          ) : (
            <><strong>{perKg(trip.hireRupees / trip.capacityKg)}</strong><span>a kg when full</span></>
          )}
        </span>
      </Link>
    </li>
  );
}
