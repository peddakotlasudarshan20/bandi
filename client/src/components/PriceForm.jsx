import { api } from '../lib/api.js';
import { indiaToday } from '../lib/format.js';
import { toNumber, useForm } from '../lib/useForm.js';
import { usePlaces } from '../lib/usePlaces.js';
import { Input, Select } from './Field.jsx';

// Used on the prices page, and on a trip that has left, where market and crop are already known.
export default function PriceForm({ trip, crop, onSaved }) {
  const places = usePlaces();
  const { field, submit, sending, message, setValues } = useForm(
    { market: trip?.market.id ?? '', crop, rupeesPerKg: '', soldOn: indiaToday() },
    async (v) => {
      await api('/prices', {
        method: 'POST',
        body: { ...v, market: v.market || undefined, rupeesPerKg: toNumber(v.rupeesPerKg), tripId: trip?.id },
      });
      setValues((old) => ({ ...old, rupeesPerKg: '' }));
      onSaved(v);
    },
  );

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{trip ? `What did you get in ${trip.market.name}?` : 'Add a price you got'}</h2>
      {!trip && (
        <div className="field-row">
          <Select label="Market" options={places.markets} groupBy="state" placeholder="Choose a market" {...field('market')} />
          <Select label="Crop" options={places.crops} {...field('crop')} />
        </div>
      )}
      <div className="field-row">
        <Input label="Price per kg" unit="₹" type="number" step="0.5" inputMode="decimal" {...field('rupeesPerKg')} />
        <Input label="Day you sold" type="date" max={indiaToday()} {...field('soldOn')} />
      </div>
      {message && <p className="notice notice-bad" role="alert">{message}</p>}
      <button className="button" disabled={sending}>{sending ? 'Saving…' : 'Save price'}</button>
    </form>
  );
}
