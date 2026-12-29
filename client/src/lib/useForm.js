import { useState } from 'react';

// Holds the values, field errors and sending state of one form.
// `send` receives the values and should throw an ApiError when the server says no.
export function useForm(initial, send) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const set = (name) => (event) => {
    setValues((v) => ({ ...v, [name]: event.target.value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    setMessage('');
    setErrors({});
    try {
      await send(values);
    } catch (error) {
      const fields = error.fields ?? {};
      setErrors(fields);
      // A message that already shows beside a field is not repeated at the bottom.
      const shown = Object.keys(fields).some((name) => form.elements[name]);
      if (!shown) setMessage(error.message);
      const first = Object.keys(fields).find((name) => form.elements[name]);
      if (first) form.elements[first].focus();
    } finally {
      setSending(false);
    }
  };

  const field = (name) => ({ name, value: values[name], onChange: set(name), error: errors[name] });
  return { values, setValues, field, submit, sending, message };
}

// Number inputs give text. An empty box is sent as undefined so the server asks for it.
export const toNumber = (text) => (String(text).trim() === '' ? undefined : Number(text));
