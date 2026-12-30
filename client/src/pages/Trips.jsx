import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Select } from '../components/Field.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import { Failed, Loading } from '../components/Status.jsx';
import TripRow from '../components/TripRow.jsx';
import { useApi } from '../lib/useApi.js';
import { usePlaces } from '../lib/usePlaces.js';

export default function Trips() {
  const places = usePlaces();
  const [params, setParams] = useSearchParams();
  const from = params.get('from');
  const market = params.get('market');
  const query = new URLSearchParams({ ...(from && { from }), ...(market && { market }) });
  const { data, error, loading, reload } = useApi(`/trips?${query}`);
  // The name travels in the address too, so that a shared link shows it.
  const place = useMemo(() => (from ? { id: from, name: params.get('near') ?? '' } : null), [from, params]);

  const change = (values) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
  };

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <h1>Find a lorry</h1>
          <p>Lorries loading within 50 km of you. Open one to see who is on it and what you would pay.</p>
        </div>
        <Link className="button" to="/trips/new">Arrange a lorry</Link>
      </div>
      <div className="filters">
        <PlaceInput label="Loading near" placeholder="Anywhere in India" value={place} onChange={(e) => change({ from: e.target.value?.id, near: e.target.value?.name })} />
        <Select label="Going to" options={places.markets} groupBy="state" placeholder="Any market" value={market ?? ''} onChange={(e) => change({ market: e.target.value })} />
      </div>
      {loading && <Loading what="lorries" />}
      {error && <Failed error={error} retry={reload} />}
      {!loading && data && data.trips.length > 0 && (
        <ul className="trip-list">{data.trips.map((trip) => <TripRow key={trip.id} trip={trip} />)}</ul>
      )}
      {!loading && data?.trips.length === 0 && (
        <div className="notice">
          <p>
            {from || market
              ? 'No lorry within 50 km is going there yet. Arrange one, and farmers near you can join it.'
              : 'No lorries are waiting for loads. Arrange one and others can join you.'}
          </p>
          <Link className="button" to="/trips/new">Arrange a lorry</Link>
        </div>
      )}
    </div>
  );
}
