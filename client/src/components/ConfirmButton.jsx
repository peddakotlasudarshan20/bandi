import { useState } from 'react';

// Asks once more on the page itself before doing something that affects other people.
// `small` is the version for table rows.
export default function ConfirmButton({ label, question, action, small = false }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const size = small ? ' button-small' : '';

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      await action();
      setAsking(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!asking) {
    return <button className={`button button-plain${size}`} onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <div className={small ? 'confirm-row' : 'notice notice-bad'} role="alertdialog" aria-label={label}>
      {(error || question) && <p>{error || question}</p>}
      <div className="actions">
        <button className={`button button-danger${size}`} onClick={run} disabled={busy} autoFocus>{label}</button>
        <button className={`button button-plain${size}`} onClick={() => setAsking(false)}>Go back</button>
      </div>
    </div>
  );
}
