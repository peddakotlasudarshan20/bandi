import { Link, useSearchParams } from 'react-router-dom';
import { Select } from '../components/Field.jsx';
import { Failed, Loading } from '../components/Status.jsx';
import TripRow from '../components/TripRow.jsx';
import { useApi } from '../lib/useApi.js';
import { usePlaces } from '../lib/usePlaces.js';

export default function Trips() {
  const places = usePlaces();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useApi(`/trips?${params}`);

  const choose = (name) => (event) => {
    const next = new URLSearchParams(params);
    if (event.target.value) next.set(name, event.target.value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Find a lorry</h1>
          <p>These lorries still have to leave. Open one to see who is on it and what you would pay.</p>
        </div>
        <Link className="button" to="/trips/new">Arrange a lorry</Link>
      </div>
      <div className="filters">
        <Select label="Loading from" options={places.towns} placeholder="Any town" value={params.get('from') ?? ''} onChange={choose('from')} />
        <Select label="Going to" options={places.markets} placeholder="Any market" value={params.get('market') ?? ''} onChange={choose('market')} />
      </div>
      {loading && <Loading what="lorries" />}
      {error && <Failed error={error} retry={reload} />}
      {!loading && data && data.trips.length > 0 && (
        <ul className="trip-list">{data.trips.map((trip) => <TripRow key={trip.id} trip={trip} />)}</ul>
      )}
      {!loading && data?.trips.length === 0 && (
        <div className="notice">
          <p>
            {params.size
              ? 'No lorry matches yet. Try any town, or arrange one so that others can join you.'
              : 'No lorries are waiting for loads. Arrange one and others can join you.'}
          </p>
          <Link className="button" to="/trips/new">Arrange a lorry</Link>
        </div>
      )}
    </div>
  );
}
