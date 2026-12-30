import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { splitHire } from '@shared/money.js';
import Lorry, { colorLoads } from '../components/lorry/Lorry.jsx';
import { Failed, Loading } from '../components/Status.jsx';
import TripRow from '../components/TripRow.jsx';
import { kg, rupees } from '../lib/format.js';
import { useApi } from '../lib/useApi.js';

const CAPACITY = 4000;
const HIRE = 6000;

// Your load goes in first and three neighbours fill the rest of the lorry.
function exampleLoads(yours) {
  const rest = CAPACITY - yours;
  const first = Math.round(rest * 0.45);
  const second = Math.round(rest * 0.33);
  return colorLoads([
    { id: 'you', kg: yours, crop: 'Tomato', isMine: true },
    { id: 'a', kg: first, crop: 'Tomato' },
    { id: 'b', kg: second, crop: 'Beans' },
    { id: 'c', kg: rest - first - second, crop: 'Brinjal' },
  ]);
}

function NextLorries() {
  const { data, error, loading, reload } = useApi('/trips');
  if (loading) return <Loading what="lorries" />;
  if (error) return <Failed error={error} retry={reload} />;
  if (!data.trips.length) {
    return <p>No lorries are waiting for loads. <Link to="/trips/new">Arrange the first one</Link>.</p>;
  }
  return <ul className="trip-list">{data.trips.slice(0, 4).map((trip) => <TripRow key={trip.id} trip={trip} />)}</ul>;
}

export default function Home() {
  const [yours, setYours] = useState(800);
  const loads = useMemo(() => exampleLoads(yours), [yours]);
  const [share] = splitHire(HIRE, loads);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-words">
            <h1>Twenty crates shouldn’t pay for a whole lorry</h1>
            <p>
              Find farmers near you who are going to the same market. Load one lorry together and split the hire by
              weight.
            </p>
            <div className="actions">
              <Link className="button" to="/trips">Find a lorry</Link>
              <Link className="button button-plain" to="/trips/new">Arrange a lorry</Link>
            </div>
          </div>
          <div className="hero-lorry">
            <Lorry loads={loads} capacityKg={CAPACITY} />
          </div>
          <div className="try">
            <label htmlFor="your-load">Your load <output htmlFor="your-load">{kg(yours)}</output></label>
            <input
              id="your-load"
              type="range"
              min="100"
              max="3000"
              step="50"
              value={yours}
              onChange={(e) => setYours(Number(e.target.value))}
            />
            <p className="try-result">
              You pay <strong>{rupees(share)}</strong> instead of <s>{rupees(HIRE)}</s>
            </p>
            <p className="hint">
              An example with a {rupees(HIRE)} hire and neighbours filling the other {kg(CAPACITY - yours)}. Your crates
              are red. Drag the lorry to turn it.
            </p>
          </div>
        </div>
      </section>
      <div className="painted-edge" aria-hidden="true" />

      <section className="wrap section">
        <div className="section-head">
          <h2>Next lorries out</h2>
          <Link to="/trips">See every lorry</Link>
        </div>
        <NextLorries />
      </section>

      <section className="wrap section steps-section">
        <h2>From field to market</h2>
        <ol className="steps">
          <li>
            <h3>Check where to sell</h3>
            <p>Type your village and see what you would keep at the eight nearest markets, after hire and commission.</p>
            <Link to="/compare">Compare markets</Link>
          </li>
          <li>
            <h3>Get on a lorry</h3>
            <p>Join one near you, or agree a hire with a driver and let others join. Your share drops as it fills.</p>
            <Link to="/trips">Find a lorry</Link>
          </li>
          <li>
            <h3>Call and pay the driver</h3>
            <p>Call or WhatsApp the driver. When bookings close, scan the driver’s QR code with your exact share filled in.</p>
            <Link to="/my-trips">See my trips</Link>
          </li>
          <li>
            <h3>Tell others the price</h3>
            <p>Add what you were paid. The next farmer then knows the market before leaving home.</p>
            <Link to="/prices">See prices</Link>
          </li>
        </ol>
      </section>
    </>
  );
}
