import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { rupees } from '../lib/format.js';
import { upiLink } from '../lib/upi.js';

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return <button type="button" className="button button-plain button-small" onClick={copy}>{copied ? 'Copied' : label}</button>;
}

// The farmer pays the driver straight from their own UPI app. Bandi shows who to pay and how
// much, and records what they say. It never touches the money, so it cannot check the payment.
export default function PayDriver({ trip, load, setPaid }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { driver } = trip;
  const amount = rupees(load.shareRupees);

  const send = async (paid) => {
    setBusy(true);
    setError('');
    try {
      await setPaid(paid);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (load.payment === 'received') {
    return (
      <section className="panel paid">
        <h2>{amount} paid</h2>
        <p>{trip.isOwner ? 'You confirmed this payment.' : `${trip.owner.name} confirmed that the driver has your money.`}</p>
      </section>
    );
  }
  if (load.payment === 'sent') {
    return (
      <section className="panel">
        <h2>You paid {amount}</h2>
        <p>{trip.isOwner ? 'Confirm it in the list of loads once the driver has the money.' : `Waiting for ${trip.owner.name} to check with the driver.`}</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="link-text" disabled={busy} onClick={() => send(false)}>I have not paid yet</button>
      </section>
    );
  }
  if (!driver) return null;

  const link = driver.upi && upiLink({ upi: driver.upi, name: driver.name, rupees: load.shareRupees, note: `Lorry to ${trip.market.name}` });
  return (
    <section className="panel pay">
      <h2>Pay the driver {amount}</h2>
      {link && (
        <>
          <div className="qr">
            <QRCodeSVG value={link} size={208} marginSize={2} title={`UPI QR code to pay ${driver.name} ${amount}`} />
          </div>
          {trip.sample && <p className="notice notice-bad">This is a sample code. Do not pay it.</p>}
          <p>Scan this in PhonePe, Google Pay, Paytm or BHIM. Your share is already filled in.</p>
          {!trip.sample && <a className="button touch-only" href={link}>Open my UPI app</a>}
          <p className="pay-line"><span>{driver.upi}</span> <CopyButton text={driver.upi} label="Copy UPI ID" /></p>
        </>
      )}
      {driver.phone && (
        <p className="pay-line">
          <span>{link ? 'Or pay to mobile' : 'Pay to this mobile number in your UPI app:'} {driver.phone}</span>{' '}
          <CopyButton text={driver.phone} label="Copy number" />
        </p>
      )}
      <p className="pay-check">Before you pay, check that your UPI app shows a name you can match to <strong>{driver.name}</strong>. If it does not, call the driver.</p>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <button className="button" disabled={busy} onClick={() => send(true)}>{busy ? 'Saving…' : `I have paid ${amount}`}</button>
      <p className="hint">Press this after paying, also if you paid cash.</p>
    </section>
  );
}
