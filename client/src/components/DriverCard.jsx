import { useState } from 'react';
import { ApiError } from '../lib/api.js';
import { useForm } from '../lib/useForm.js';
import DriverFields, { driverBody, driverValues } from './DriverFields.jsx';

function DriverForm({ driver, save, onDone }) {
  const { field, submit, sending, message } = useForm(driverValues(driver), async (values) => {
    try {
      await save(driverBody(values));
    } catch (error) {
      // The server names the fields without the "driver." that this form uses.
      const fields = Object.fromEntries(Object.entries(error.fields ?? {}).map(([k, v]) => [`driver.${k}`, v]));
      throw new ApiError(error.status, error.message, fields);
    }
    onDone();
  });
  return (
    <form onSubmit={submit} noValidate>
      <DriverFields field={field} />
      {message && <p className="notice notice-bad" role="alert">{message}</p>}
      <div className="actions">
        <button className="button" disabled={sending}>{sending ? 'Saving…' : 'Save driver'}</button>
        <button type="button" className="button button-plain" onClick={onDone}>Go back</button>
      </div>
    </form>
  );
}

export default function DriverCard({ trip, save }) {
  const [editing, setEditing] = useState(false);
  const { driver } = trip;
  const somePaid = trip.loads.some((load) => load.payment === 'sent' || load.payment === 'received');

  return (
    <section className="panel">
      <h2>Lorry driver</h2>
      {editing ? (
        <DriverForm driver={driver} save={save} onDone={() => setEditing(false)} />
      ) : driver ? (
        <>
          <p className="driver-name">
            <strong>{driver.name}</strong>
            {driver.vehicle && <span className="plate">{driver.vehicle}</span>}
          </p>
          {driver.phone ? (
            <div className="actions">
              <a className="button" href={`tel:+91${driver.phone}`}>Call {driver.phone}</a>
              <a className="button button-plain" href={`https://wa.me/91${driver.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
            </div>
          ) : (
            <p className="hint">This is a sample lorry, so there is no driver to call.</p>
          )}
        </>
      ) : (
        <p>{trip.isOwner ? 'Add the driver so that farmers can call and pay them.' : `${trip.owner.name} has not added the driver yet.`}</p>
      )}
      {trip.isOwner && !editing && !somePaid && trip.status === 'open' && (
        <button className="link-text" onClick={() => setEditing(true)}>{driver ? 'Change driver details' : 'Add the driver'}</button>
      )}
    </section>
  );
}
