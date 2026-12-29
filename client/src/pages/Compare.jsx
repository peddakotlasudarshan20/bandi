import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Input, Select } from '../components/Field.jsx';
import { Failed, Loading, SampleTag } from '../components/Status.jsx';
import { useAuth } from '../lib/auth.jsx';
import { duration, kg, rupees, shortDay } from '../lib/format.js';
import { rankMarkets } from '../lib/takeHome.js';
import { useApi } from '../lib/useApi.js';
import { usePlaces } from '../lib/usePlaces.js';

function MarketRow({ market, best, scale, trade, price, onPrice }) {
  const { result, road } = market;
  const width = (value) => `${(Math.max(value, 0) / scale) * 100}%`;
  return (
    <li className={best ? 'market-row is-best' : 'market-row'}>
      <div className="market-name">
        <h2>{market.name}</h2>
        <p className="hint">
          {road.km ? `${road.km} km, ${duration(road.minutes)} by road` : 'In your town'}
          {road.estimated && road.km > 0 && ' (estimate)'}
        </p>
      </div>
      <div className="market-price">
        <Input
          label={`Price in ${market.name}`}
          unit="₹"
          type="number"
          step="0.5"
          inputMode="decimal"
          placeholder={market.price ? String(market.price.rupeesPerKg) : 'Add'}
          value={price}
          onChange={(e) => onPrice(e.target.value)}
        />
        <p className="hint">
          {price ? 'Your price' : market.price ? <>Reported {shortDay(market.price.soldOn)} {market.price.sample && <SampleTag />}</> : 'No reports this week'}
        </p>
      </div>
      <div className="market-money">
        {result ? (
          <>
            <p className="keep"><strong>{rupees(result.net)}</strong> {result.net < 0 ? 'loss' : 'you keep'}{best && <span className="best">Best</span>}</p>
            <div className="split" aria-hidden="true">
              <span className="split-net" style={{ width: width(result.net) }} />
              <span className="split-hire" style={{ width: width(Math.min(result.hire, result.sale)) }} />
              <span className="split-fee" style={{ width: width(result.commission) }} />
            </div>
            <p className="hint">Sale {rupees(result.sale)}, hire {rupees(result.hire)}, commission {rupees(result.commission)}</p>
          </>
        ) : (
          <p className="hint">Type a price to see what you would keep.</p>
        )}
        <Link className="market-link" to={`/trips?${new URLSearchParams({ from: trade.from, market: market.id })}`}>Lorries going there</Link>
      </div>
    </li>
  );
}

export default function Compare() {
  const places = usePlaces();
  const { user } = useAuth();
  const [from, setFrom] = useState(null);
  const [crop, setCrop] = useState('Tomato');
  const [amounts, setAmounts] = useState({ kg: '800', capacityKg: '4000', ratePerKm: '45', commissionPercent: '5' });
  const [shared, setShared] = useState(true);
  const [ownPrices, setOwnPrices] = useState({});

  const town = from ?? user?.town ?? 'madanapalle';
  const { data, error, loading, reload } = useApi(`/compare?${new URLSearchParams({ from: town, crop })}`);
  const amount = (name) => ({
    value: amounts[name],
    onChange: (e) => setAmounts({ ...amounts, [name]: e.target.value }),
    type: 'number',
    min: '0',
    inputMode: 'numeric',
  });

  const inputs = {
    kg: Number(amounts.kg),
    capacityKg: Number(amounts.capacityKg),
    ratePerKm: Number(amounts.ratePerKm),
    commissionPercent: Number(amounts.commissionPercent),
    shared,
  };
  const problem =
    !(inputs.kg > 0) ? 'Enter the weight you want to sell.'
    : !(inputs.capacityKg > 0) ? 'Enter what the lorry can carry.'
    : inputs.kg > inputs.capacityKg ? 'Your load is more than this lorry can carry. Enter a bigger lorry.'
    : inputs.ratePerKm < 0 || inputs.commissionPercent < 0 || inputs.commissionPercent > 100 ? 'Check the hire and commission.'
    : null;
  const ranked = useMemo(
    () => (data && !problem ? rankMarkets(data.markets, inputs, ownPrices) : []),
    [data, problem, amounts, shared, ownPrices],
  );
  const scale = Math.max(1, ...ranked.map((m) => m.result?.sale ?? 0));

  return (
    <div className="wrap page">
      <h1>Where to sell</h1>
      <p>See what you would keep at each market after the lorry and the commission agent are paid.</p>
      <div className="compare-grid">
        <form className="compare-form" onSubmit={(e) => e.preventDefault()}>
          <Select label="Loading from" options={places.towns} value={town} onChange={(e) => setFrom(e.target.value)} />
          <Select label="Crop" options={places.crops} value={crop} onChange={(e) => { setCrop(e.target.value); setOwnPrices({}); }} />
          <Input label="Your weight" unit="kg" {...amount('kg')} />
          <Input label="Lorry carries" unit="kg" {...amount('capacityKg')} />
          <Input label="Hire per km" hint="Double it if you also pay for the empty trip back" unit="₹" {...amount('ratePerKm')} />
          <Input label="Agent’s commission" unit="%" {...amount('commissionPercent')} />
          <fieldset className="choice">
            <legend>Who pays for the lorry?</legend>
            <label><input type="radio" name="shared" checked={shared} onChange={() => setShared(true)} /> Shared, and full</label>
            <label><input type="radio" name="shared" checked={!shared} onChange={() => setShared(false)} /> Only me</label>
          </fieldset>
        </form>
        <section aria-live="polite">
          {problem && <p className="notice notice-bad">{problem}</p>}
          {!problem && loading && <Loading what="markets" />}
          {!problem && error && <Failed error={error} retry={reload} />}
          {!problem && !loading && data && (
            <>
              <p className="legend">
                For {kg(inputs.kg)} of {crop.toLowerCase()}:
                <span><i className="split-net" /> you keep</span>
                <span><i className="split-hire" /> hire</span>
                <span><i className="split-fee" /> commission</span>
              </p>
              <ul className="market-list">
                {ranked.map((market, i) => (
                  <MarketRow
                    key={market.id}
                    market={market}
                    best={i === 0 && market.result?.net > 0}
                    scale={scale}
                    trade={{ from: town }}
                    price={ownPrices[market.id] ?? ''}
                    onPrice={(value) => setOwnPrices({ ...ownPrices, [market.id]: value })}
                  />
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
