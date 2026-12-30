import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { request, upload } from './api';
import { clearToken, loadToken, saveToken } from './storage';

const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }) {
  const [session, setSession] = useState({ status: 'loading', token: null, user: null });

  const logOut = useCallback(async () => {
    await clearToken().catch(() => {});
    setSession({ status: 'out', token: null, user: null });
  }, []);

  const restore = useCallback(async () => {
    setSession({ status: 'loading', token: null, user: null });
    const token = await loadToken().catch(() => null);
    if (!token) return setSession({ status: 'out', token: null, user: null });
    try {
      const { user } = await request('GET', '/me', { token });
      setSession({ status: 'in', token, user });
    } catch (err) {
      // Stay logged in when only the internet is missing.
      if (err.code === 'LOGIN_NEEDED' || err.code === 'USER_ONLY' || err.code === 'ACCOUNT_PAUSED') return logOut();
      setSession({ status: 'error', token: null, user: null, message: err.message });
    }
  }, [logOut]);

  useEffect(() => {
    restore();
  }, [restore]);

  const logIn = useCallback(async ({ token, user }) => {
    await saveToken(token).catch(() => {});
    setSession({ status: 'in', token, user });
  }, []);

  const setUser = useCallback((user) => setSession((s) => ({ ...s, user })), []);

  // Every call that needs a login goes through here.
  const { token } = session;
  const api = useCallback(
    async (method, path, body) => {
      try {
        return await request(method, path, { body, token });
      } catch (err) {
        if (err.code === 'LOGIN_NEEDED' || err.code === 'USER_ONLY' || err.code === 'ACCOUNT_PAUSED') await logOut();
        throw err;
      }
    },
    [token, logOut],
  );

  const send = useCallback((asset, onProgress) => upload(asset, { token, onProgress }), [token]);

  const value = useMemo(() => ({ ...session, api, send, logIn, logOut, setUser, restore }), [session, api, send, logIn, logOut, setUser, restore]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
