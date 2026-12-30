import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DriverFields, { driverBody, driverValues } from '../components/DriverFields.jsx';
import { Input, Select } from '../components/Field.jsx';
import Lorry, { colorLoads } from '../components/lorry/Lorry.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { indiaDateTime, indiaToday, kg, perKg } from '../lib/format.js';
import { readLastPlace } from '../lib/lastPlace.js';
import { toNumber, useForm } from '../lib/useForm.js';
import { usePlaces } from '../lib/usePlaces.js';

const DAY = 24 * 60 * 60 * 1000;

export default function NewTrip() {
  const { user } = useAuth();
  const places = usePlaces();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const { values, field, submit, sending, message } = useForm(
    {
      from: params.get('from') ? { id: params.get('from'), name: params.get('near') ?? '' } : readLastPlace() ?? user.town,
      market: params.get('market') ?? '',
      pickup: '',
      departAt: indiaToday(new Date(Date.now() + DAY)),
      time: '04:00',
      capacityKg: '4000',
      hireRupees: '',
      note: '',
      ...driverValues(),
      'load.crop': params.get('crop') ?? 'Tomato',
      'load.kg': params.get('kg') ?? '',
    },
    async (v) => {
      const { trip } = await api('/trips', {
        method: 'POST',
        body: {
          from: v.from?.id,
          market: v.market || undefined,
          pickup: v.pickup,
          departAt: indiaDateTime(v.departAt, v.time),
          capacityKg: toNumber(v.capacityKg),
          hireRupees: toNumber(v.hireRupees),
          note: v.note,
          driver: driverBody(v),
          load: { crop: v['load.crop'], kg: toNumber(v['load.kg']) },
        },
      });
      navigate(`/trips/${trip.id}`);
    },
  );

  const capacity = Number(values.capacityKg);
  const mine = Number(values['load.kg']);
  const crop = values['load.crop'];
  const fits = capacity >= 500 && mine > 0 && mine <= capacity;
  const loads = useMemo(
    () => (fits ? colorLoads([{ id: 'you', kg: mine, crop, isMine: true }]) : []),
    [fits, mine, crop],
  );
  const hire = Number(values.hireRupees);

  return (
    <div className="wrap page">
      <h1>Arrange a lorry</h1>
      <p>Agree the hire with a driver first. Then add the lorry here so that other farmers can join it.</p>
      <div className="form-with-lorry">
        <form onSubmit={submit} noValidate>
          <fieldset>
            <legend>The road</legend>
            <div className="field-row">
              <PlaceInput label="Loading from" {...field('from')} />
              <Select label="Going to" options={places.markets} groupBy="state" placeholder="Choose a market" {...field('market')} />
            </div>
            <Input label="Loading place" hint="A spot everyone nearby knows" placeholder="Market yard gate" maxLength={120} {...field('pickup')} />
            <div className="field-row">
              <Input label="Day it leaves" type="date" min={indiaToday()} {...field('departAt')} />
              <Input label="Time" type="time" {...field('time')} />
            </div>
          </fieldset>
          <fieldset>
            <legend>The lorry</legend>
            <div className="field-row">
              <Input label="It can carry" unit="kg" type="number" inputMode="numeric" {...field('capacityKg')} />
              <Input label="Hire for the whole lorry" unit="₹" type="number" inputMode="numeric" {...field('hireRupees')} />
            </div>
            <Input label="Note for other farmers (optional)" maxLength={300} {...field('note')} />
          </fieldset>
          <fieldset>
            <legend>The driver</legend>
            <DriverFields field={field} />
          </fieldset>
          <fieldset>
            <legend>Your load</legend>
            <div className="field-row">
              <Select label="Crop" options={places.crops} {...field('load.crop')} />
              <Input label="Weight" unit="kg" type="number" inputMode="numeric" {...field('load.kg')} />
            </div>
          </fieldset>
          {message && <p className="notice notice-bad" role="alert">{message}</p>}
          <button className="button" disabled={sending}>{sending ? 'Adding the lorry…' : 'Add this lorry'}</button>
        </form>
        <aside className="lorry-side">
          <Lorry loads={loads} capacityKg={capacity >= 500 ? capacity : 4000} />
          <p>
            {fits ? `${kg(capacity - mine)} is free for others.` : 'Enter your weight to see it on the lorry.'}{' '}
            {hire > 0 && capacity >= 500 && `A full lorry works out at ${perKg(hire / capacity)} a kg.`}
          </p>
        </aside>
      </div>
    </div>
  );
}
