import { Link, Navigate, useLocation } from 'react-router-dom';
import { Input, Select } from '../components/Field.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useForm } from '../lib/useForm.js';
import { usePlaces } from '../lib/usePlaces.js';

export default function Account({ mode }) {
  const isNew = mode === 'register';
  const { user, signIn, register } = useAuth();
  const { towns } = usePlaces();
  const { state } = useLocation();
  const { field, submit, sending, message } = useForm(
    { name: '', phone: '', password: '', town: 'madanapalle' },
    ({ name, phone, password, town }) => (isNew ? register({ name, phone, password, town }) : signIn({ phone, password })),
  );

  // Covers both signing in just now and opening this page while already signed in.
  if (user) return <Navigate to={state?.from ?? '/trips'} replace />;

  return (
    <div className="wrap page narrow">
      <h1>{isNew ? 'Create an account' : 'Sign in'}</h1>
      <form onSubmit={submit} noValidate>
        {isNew && <Input label="Your name" autoComplete="name" {...field('name')} />}
        <Input
          label="Mobile number"
          hint={isNew ? 'Shown only to farmers on the same lorry as you' : undefined}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          autoComplete="tel-national"
          {...field('phone')}
        />
        <Input
          label="Password"
          hint={isNew ? 'At least 8 characters' : undefined}
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          {...field('password')}
        />
        {isNew && <Select label="Your town" hint="Or the nearest one" options={towns} {...field('town')} />}
        {message && <p className="notice notice-bad" role="alert">{message}</p>}
        <button className="button" disabled={sending}>
          {isNew ? (sending ? 'Creating…' : 'Create account') : sending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p>
        {isNew ? 'Already have an account? ' : 'New to Bandi? '}
        <Link to={isNew ? '/sign-in' : '/register'} state={state}>{isNew ? 'Sign in' : 'Create an account'}</Link>
      </p>
    </div>
  );
}
