import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Select } from '../components/Field.jsx';
import PriceForm from '../components/PriceForm.jsx';
import { Failed, Loading, SampleTag } from '../components/Status.jsx';
import { useAuth } from '../lib/auth.jsx';
import { perKg, shortDay } from '../lib/format.js';
import { useApi } from '../lib/useApi.js';
import { usePlaces } from '../lib/usePlaces.js';

export default function Prices() {
  const { crops } = usePlaces();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(false);
  const crop = params.get('crop') ?? 'Tomato';
  const { data, error, loading, reload } = useApi(`/prices?crop=${encodeURIComponent(crop)}`);
  const latest = [...(data?.latest ?? [])].sort((a, b) => b.rupeesPerKg - a.rupeesPerKg);

  const onSaved = (price) => {
    setSaved(true);
    if (price.crop === crop) reload();
    else setParams({ crop: price.crop }, { replace: true });
  };

  return (
    <div className="wrap page">
      <h1>Prices farmers got</h1>
      <p>Each market shows the middle price from its latest day of sales in the past week.</p>
      <div className="filters">
        <Select label="Crop" options={crops.length ? crops : [crop]} value={crop} onChange={(e) => setParams({ crop: e.target.value }, { replace: true })} />
      </div>
      <div className="trip-grid">
        <section>
          {loading && <Loading what="prices" />}
          {error && <Failed error={error} retry={reload} />}
          {!loading && data && (latest.length ? (
            <ul className="price-board">
              {latest.map((p) => (
                <li key={p.market.id}>
                  <span className="price-market">{p.market.name} {p.sample && <SampleTag />}</span>
                  <strong>{perKg(p.rupeesPerKg)}</strong>
                  <span className="hint">a kg on {shortDay(p.soldOn)}, from {p.reports} {p.reports === 1 ? 'farmer' : 'farmers'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="notice">Nobody has added a {crop.toLowerCase()} price this week. Add yours to start the board.</p>
          ))}
          {!loading && data?.reports.length > 0 && (
            <>
              <h2>Latest reports</h2>
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Day</th><th>Market</th><th>Farmer</th><th className="num">Per kg</th></tr></thead>
                  <tbody>
                    {data.reports.map((r) => (
                      <tr key={r.id}>
                        <td>{shortDay(r.soldOn)}</td>
                        <td>{r.market.name}</td>
                        <td>{r.reporter}{r.fromTrip && <span className="hint"> after a Bandi trip</span>}</td>
                        <td className="num">{perKg(r.rupeesPerKg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
        <aside>
          {saved && <p className="notice" role="status">Price saved. Thank you.</p>}
          {user ? (
            <PriceForm key={crop} crop={crop} onSaved={onSaved} />
          ) : (
            <div className="panel">
              <h2>Add a price you got</h2>
              <p>Sign in so that other farmers know who reported it.</p>
              <Link className="button" to="/sign-in" state={{ from: `/prices?${params}` }}>Sign in</Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
