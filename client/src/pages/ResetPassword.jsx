import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Input } from '../components/Field.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useForm } from '../lib/useForm.js';

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  // The code is after the # in the link, a part that browsers never send to a server.
  const [token] = useState(() => window.location.hash.slice(1));
  const [done, setDone] = useState(false);
  const { field, submit, sending, message } = useForm({ password: '' }, async ({ password }) => {
    await resetPassword({ token, password });
    setDone(true);
  });

  if (done) return <Navigate to="/trips" replace />;
  return (
    <div className="wrap page narrow">
      <h1>Choose a new password</h1>
      <form onSubmit={submit} noValidate>
        <Input label="New password" hint="At least 8 characters" type="password" autoComplete="new-password" {...field('password')} />
        {message && <p className="notice notice-bad" role="alert">{message}</p>}
        <button className="button" disabled={sending}>{sending ? 'Saving…' : 'Save password'}</button>
      </form>
      <p><Link to="/forgot-password">Ask for a new link</Link></p>
    </div>
  );
}
