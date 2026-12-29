import { Link } from 'react-router-dom';
import { Failed, Loading } from '../components/Status.jsx';
import TripRow from '../components/TripRow.jsx';
import { useApi } from '../lib/useApi.js';

export default function MyTrips() {
  const { data, error, loading, reload } = useApi('/trips?mine=1');
  const trips = data?.trips ?? [];
  const coming = trips.filter((t) => !t.departed && t.status === 'open').reverse();
  const past = trips.filter((t) => t.departed || t.status !== 'open');

  return (
    <div className="wrap page">
      <h1>My trips</h1>
      {loading && <Loading what="your trips" />}
      {error && <Failed error={error} retry={reload} />}
      {!loading && data && trips.length === 0 && (
        <div className="notice">
          <p>You have no loads on any lorry yet.</p>
          <Link className="button" to="/trips">Find a lorry</Link>
        </div>
      )}
      {coming.length > 0 && (
        <section className="section-tight">
          <h2>Coming up</h2>
          <ul className="trip-list">{coming.map((t) => <TripRow key={t.id} trip={t} />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section className="section-tight">
          <h2>Finished</h2>
          <p>Open a trip that has left to add the price you got.</p>
          <ul className="trip-list">{past.map((t) => <TripRow key={t.id} trip={t} />)}</ul>
        </section>
      )}
    </div>
  );
}
