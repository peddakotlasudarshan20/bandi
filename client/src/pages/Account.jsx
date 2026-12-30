import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Input, Select } from '../components/Field.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useApi } from '../lib/useApi.js';
import { useForm } from '../lib/useForm.js';
import { usePlaces } from '../lib/usePlaces.js';

const PhoneInput = (props) => (
  <Input
    label="Mobile number"
    hint="Shown only to farmers on the same lorry as you"
    type="tel"
    inputMode="numeric"
    maxLength={10}
    autoComplete="tel-national"
    {...props}
  />
);

function PasswordForm({ isNew }) {
  const { signIn, register } = useAuth();
  const { towns } = usePlaces();
  const { field, submit, sending, message } = useForm(
    { login: '', name: '', phone: '', email: '', password: '', town: 'madanapalle' },
    ({ login, password, ...details }) => (isNew ? register({ ...details, password }) : signIn({ login, password })),
  );

  return (
    <form onSubmit={submit} noValidate>
      {isNew ? (
        <>
          <Input label="Your name" autoComplete="name" {...field('name')} />
          <PhoneInput {...field('phone')} />
          <Input label="Email" hint="We write when someone joins or cancels your lorry" type="email" autoComplete="email" {...field('email')} />
        </>
      ) : (
        <Input label="Mobile number or email" autoComplete="username" autoCapitalize="none" {...field('login')} />
      )}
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
  );
}

// Google gives a name and an email. Farmers on a lorry also need a number to call.
function GoogleDetails({ name, credential }) {
  const { signInWithGoogle } = useAuth();
  const { towns } = usePlaces();
  const { field, submit, sending, message } = useForm({ phone: '', town: 'madanapalle' }, ({ phone, town }) =>
    signInWithGoogle({ credential, phone, town }));

  return (
    <div className="wrap page narrow">
      <h1>One last step</h1>
      <p>Welcome{name && `, ${name}`}. Add these once, and next time Google signs you straight in.</p>
      <form onSubmit={submit} noValidate>
        <PhoneInput {...field('phone')} />
        <Select label="Your town" hint="Or the nearest one" options={towns} {...field('town')} />
        {message && <p className="notice notice-bad" role="alert">{message}</p>}
        <button className="button" disabled={sending}>{sending ? 'Creating…' : 'Create account'}</button>
      </form>
    </div>
  );
}

export default function Account({ mode }) {
  const isNew = mode === 'register';
  const { user, signInWithGoogle } = useAuth();
  const { state } = useLocation();
  const { data: options } = useApi('/auth/options');
  const [pending, setPending] = useState(null);
  const [googleError, setGoogleError] = useState('');

  // Covers both signing in just now and opening this page while already signed in.
  if (user) return <Navigate to={state?.from ?? (user.role === 'admin' ? '/admin' : '/trips')} replace />;
  if (pending) return <GoogleDetails {...pending} />;

  const onCredential = async (credential) => {
    setGoogleError('');
    try {
      const result = await signInWithGoogle({ credential });
      if (result.needsDetails) setPending({ credential, name: result.name });
    } catch (error) {
      setGoogleError(error.message);
    }
  };

  return (
    <div className="wrap page narrow">
      <h1>{isNew ? 'Create an account' : 'Sign in'}</h1>
      {options?.googleClientId && (
        <div className="google-area">
          <GoogleButton clientId={options.googleClientId} onCredential={onCredential} />
          {googleError && <p className="notice notice-bad" role="alert">{googleError}</p>}
          <p className="or">or</p>
        </div>
      )}
      <PasswordForm isNew={isNew} />
      {!isNew && <p><Link to="/forgot-password">Forgot password?</Link></p>}
      <p>
        {isNew ? 'Already have an account? ' : 'New to Bandi? '}
        <Link to={isNew ? '/sign-in' : '/register'} state={state}>{isNew ? 'Sign in' : 'Create an account'}</Link>
      </p>
    </div>
  );
}
