import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { splitHire } from '@shared/money.js';
import { Input, Select } from '../components/Field.jsx';
import Lorry, { colorLoads } from '../components/lorry/Lorry.jsx';
import PriceForm from '../components/PriceForm.jsx';
import { Failed, Loading, SampleTag } from '../components/Status.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { kg, rupees, tripDay, tripTime } from '../lib/format.js';
import { useApi } from '../lib/useApi.js';
import { toNumber, useForm } from '../lib/useForm.js';
import { usePlaces } from '../lib/usePlaces.js';

function rainText({ mm, chance }) {
  if (mm < 1) return `Dry (${chance}% chance of rain)`;
  return `${mm < 10 ? 'Light rain' : 'Heavy rain'}, ${mm} mm (${chance}% chance)`;
}

function Rain({ trip }) {
  const { data } = useApi(`/trips/${trip.id}/rain`);
  if (!data?.rain) return null;
  const { pickup, market } = data.rain;
  const wet = Math.max(pickup.mm, market.mm) >= 1;
  return (
    <div className={wet ? 'notice notice-rain' : 'notice'}>
      <h2>Rain on the day</h2>
      <dl className="facts">
        <div><dt>{trip.from.name}</dt><dd>{rainText(pickup)}</dd></div>
        <div><dt>{trip.market.name}</dt><dd>{rainText(market)}</dd></div>
      </dl>
      {wet && <p>Ask for a covered lorry or bring a sheet.</p>}
    </div>
  );
}

function JoinForm({ trip, form }) {
  const { crops } = usePlaces();
  const left = trip.capacityKg - trip.bookedKg;
  const mine = Number(form.values.kg);
  const fits = mine > 0 && mine <= left;
  const share = fits && splitHire(trip.hireRupees, [...trip.loads, { kg: mine }]).at(-1);

  return (
    <form className="panel" onSubmit={form.submit} noValidate>
      <h2>Put your load on</h2>
      <div className="field-row">
        <Select label="Crop" options={crops} {...form.field('crop')} />
        <Input label="Weight" hint={`${kg(left)} is free`} unit="kg" type="number" inputMode="numeric" {...form.field('kg')} />
      </div>
      <p className="share" aria-live="polite">
        {share ? <>You pay <strong>{rupees(share)}</strong> now, and less if more farmers join.</> : 'Enter your weight to see your share.'}
      </p>
      {form.message && <p className="notice notice-bad" role="alert">{form.message}</p>}
      <button className="button" disabled={form.sending}>{form.sending ? 'Joining…' : 'Join this lorry'}</button>
    </form>
  );
}

// Asks once more on the page itself before giving up a place or cancelling for everyone.
function ConfirmButton({ label, question, action }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setBusy(true);
    try {
      await action();
      setAsking(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!asking) return <button className="button button-plain" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="notice notice-bad" role="alertdialog" aria-label={label}>
      <p>{error || question}</p>
      <div className="actions">
        <button className="button button-danger" onClick={run} disabled={busy} autoFocus>{label}</button>
        <button className="button button-plain" onClick={() => setAsking(false)}>Go back</button>
      </div>
    </div>
  );
}

function TripView({ trip, setTrip }) {
  const { user, ready } = useAuth();
  const { pathname } = useLocation();
  const [priceSaved, setPriceSaved] = useState(false);
  const open = trip.status === 'open' && !trip.departed;
  const canJoin = open && user && !trip.isAboard && trip.bookedKg < trip.capacityKg;
  const mine = trip.loads.find((load) => load.isMine);

  const update = async (path, options) => {
    const data = await api(`/trips/${trip.id}${path}`, options);
    setTrip(data);
  };
  const form = useForm({ crop: 'Tomato', kg: '' }, (v) =>
    update('/loads', { method: 'POST', body: { crop: v.crop, kg: toNumber(v.kg) } }));

  // While the farmer types a weight, the crates it would take are shown on the lorry.
  const previewKg = canJoin ? Number(form.values.kg) : 0;
  const previewCrop = form.values.crop;
  const loads = useMemo(() => {
    const fits = previewKg > 0 && previewKg <= trip.capacityKg - trip.bookedKg;
    return colorLoads(fits ? [...trip.loads, { id: 'you', kg: previewKg, crop: previewCrop, isMine: true }] : trip.loads);
  }, [trip, previewKg, previewCrop]);

  return (
    <div className="wrap page">
      <p className="back"><Link to="/trips">All lorries</Link></p>
      <h1>{trip.from.name} to {trip.market.name}</h1>
      <p className="trip-lead">
        {trip.departed ? 'Left' : 'Leaves'} {tripDay(trip.departAt)} at {tripTime(trip.departAt)}. Loading place: {trip.pickup}{' '}
        {trip.sample && <SampleTag />}
      </p>
      {trip.status === 'cancelled' && <p className="notice notice-bad">This trip was cancelled by {trip.owner.name}.</p>}

      <div className="trip-grid">
        <section className="trip-main">
          <div className="lorry-stage"><Lorry loads={loads} capacityKg={trip.capacityKg} /></div>
          <h2>Loads on this lorry</h2>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Farmer</th><th>Crop</th><th className="num">Weight</th><th className="num">Share of hire</th></tr></thead>
              <tbody>
                {trip.loads.map((load) => (
                  <tr key={load.id} className={load.isMine ? 'is-mine' : undefined}>
                    <td>
                      <span className="swatch" style={{ background: loads.find((l) => l.id === load.id)?.color }} />
                      {load.isMine ? 'You' : load.name}
                      {load.phone && !load.isMine && <a className="phone" href={`tel:+91${load.phone}`}>{load.phone}</a>}
                    </td>
                    <td>{load.crop}</td>
                    <td className="num">{kg(load.kg)}</td>
                    <td className="num">{rupees(load.shareRupees)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan="2">Total</td><td className="num">{kg(trip.bookedKg)}</td><td className="num">{rupees(trip.hireRupees)}</td></tr></tfoot>
            </table>
          </div>
          {open && !trip.isAboard && <p className="hint">Phone numbers appear once your load is on the lorry.</p>}
        </section>

        <aside className="trip-side">
          <dl className="facts">
            <div><dt>Arranged by</dt><dd>{trip.isOwner ? 'You' : trip.owner.name}</dd></div>
            <div><dt>Lorry carries</dt><dd>{kg(trip.capacityKg)}</dd></div>
            <div><dt>Space left</dt><dd>{kg(trip.capacityKg - trip.bookedKg)}</dd></div>
            <div><dt>Hire for the lorry</dt><dd>{rupees(trip.hireRupees)}</dd></div>
          </dl>
          {trip.note && <p className="note">{trip.note}</p>}

          {canJoin && <JoinForm trip={trip} form={form} />}
          {open && ready && !user && (
            <div className="panel">
              <h2>Put your load on</h2>
              <p>Sign in to join this lorry and see phone numbers.</p>
              <Link className="button" to="/sign-in" state={{ from: pathname }}>Sign in</Link>
            </div>
          )}
          {open && !trip.isAboard && trip.bookedKg >= trip.capacityKg && <p className="notice">This lorry is full.</p>}
          {open && mine && (
            <div className="panel">
              <h2>You’re on this lorry</h2>
              <p>Your share is <strong>{rupees(mine.shareRupees)}</strong> for {kg(mine.kg)}. It drops if more farmers join.</p>
              {trip.isOwner ? (
                <ConfirmButton
                  label="Cancel trip"
                  question={trip.loads.length > 1 ? 'This cancels the lorry for every farmer on it. Call them first.' : 'This takes the lorry off Bandi.'}
                  action={() => update('/cancel', { method: 'POST' })}
                />
              ) : (
                <ConfirmButton
                  label="Take my load off"
                  question="Your space goes to someone else, and the other farmers pay more."
                  action={() => update('/loads/mine', { method: 'DELETE' })}
                />
              )}
            </div>
          )}
          {trip.departed && trip.status === 'open' && mine && (
            priceSaved ? (
              <p className="notice" role="status">Price saved. <Link to={`/prices?crop=${encodeURIComponent(mine.crop)}`}>See {mine.crop.toLowerCase()} prices</Link></p>
            ) : (
              <PriceForm trip={trip} crop={mine.crop} onSaved={() => setPriceSaved(true)} />
            )
          )}
          {open && <Rain trip={trip} />}
        </aside>
      </div>
    </div>
  );
}

export default function Trip() {
  const { id } = useParams();
  const { user } = useAuth();
  // Signing in changes what the server shows, so the user is part of the key.
  return <TripLoader key={`${id}:${user?.id ?? ''}`} id={id} />;
}

function TripLoader({ id }) {
  const { data, error, loading, reload, setData } = useApi(`/trips/${id}`);
  if (loading) return <Loading what="the trip" />;
  if (error) {
    return (
      <div className="wrap page">
        <h1>{error.status === 404 ? 'Trip not found' : 'The trip did not load'}</h1>
        <Failed error={error} retry={error.status === 404 ? undefined : reload} />
        <p><Link to="/trips">See every lorry</Link></p>
      </div>
    );
  }
  return <TripView trip={data.trip} setTrip={setData} />;
}
