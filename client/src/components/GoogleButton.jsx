import { useEffect, useRef, useState } from 'react';

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading = null;

function loadGoogle() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve(window.google);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Google did not load.'));
    };
    document.head.append(script);
  });
  return loading;
}

// Google draws this button itself, and gives back a signed credential for the server to check.
export default function GoogleButton({ clientId, onCredential }) {
  const box = useRef(null);
  const latest = useRef(onCredential);
  const [failed, setFailed] = useState(false);
  latest.current = onCredential;

  useEffect(() => {
    let active = true;
    loadGoogle()
      .then((google) => {
        if (!active) return;
        google.accounts.id.initialize({ client_id: clientId, callback: (r) => latest.current(r.credential) });
        google.accounts.id.renderButton(box.current, {
          theme: 'outline', size: 'large', text: 'continue_with', width: Math.min(400, box.current.offsetWidth),
        });
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [clientId]);

  if (failed) return <p className="hint">Google sign-in did not load. Use your phone number or email instead.</p>;
  return <div ref={box} className="google-button" />;
}
