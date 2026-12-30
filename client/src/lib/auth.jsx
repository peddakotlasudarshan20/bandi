import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      async signIn(details) {
        setUser((await api('/auth/login', { method: 'POST', body: details })).user);
      },
      async register(details) {
        setUser((await api('/auth/register', { method: 'POST', body: details })).user);
      },
      // Answers { needsDetails: true } when a new farmer still has to give a phone number.
      async signInWithGoogle(details) {
        const result = await api('/auth/google', { method: 'POST', body: details });
        if (result.user) setUser(result.user);
        return result;
      },
      async resetPassword(details) {
        setUser((await api('/auth/reset-password', { method: 'POST', body: details })).user);
      },
      async signOut() {
        await api('/auth/logout', { method: 'POST' });
        setUser(null);
      },
    }),
    [user, ready],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
