import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Input } from '../components/Field.jsx';
import { api } from '../lib/api.js';
import { useForm } from '../lib/useForm.js';

export default function ForgotPassword() {
  const [sentTo, setSentTo] = useState('');
  const { field, submit, sending, message } = useForm({ email: '' }, async ({ email }) => {
    await api('/auth/forgot-password', { method: 'POST', body: { email } });
    setSentTo(email);
  });

  return (
    <div className="wrap page narrow">
      <h1>Forgot password</h1>
      {sentTo ? (
        <p className="notice" role="status">
          If {sentTo} has an account, a link is on its way. It works for 30 minutes. Check your spam folder too.
        </p>
      ) : (
        <form onSubmit={submit} noValidate>
          <Input label="Email" hint="The one you gave when you made your account" type="email" autoComplete="email" {...field('email')} />
          {message && <p className="notice notice-bad" role="alert">{message}</p>}
          <button className="button" disabled={sending}>{sending ? 'Sending…' : 'Send the link'}</button>
        </form>
      )}
      <p><Link to="/sign-in">Back to sign in</Link></p>
    </div>
  );
}
