import Constants from 'expo-constants';

// In development the phone talks to the computer that runs Expo, on port 4000.
// For the real app, set EXPO_PUBLIC_API_URL, for example https://api.yourapp.in/api/v1/user
function findServer() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv.endsWith('/api') ? `${fromEnv}/v1/user` : fromEnv;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';
  return `http://${host}:4000/api/v1/user`;
}
const SERVER = findServer();

export class ApiError extends Error {
  constructor(message, code, field) {
    super(message);
    this.code = code;
    this.field = field;
  }
}

export async function request(method, path, { body, token } = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch(SERVER + path, {
      method,
      signal: stop.signal,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      throw new ApiError(data?.error?.message || 'Something went wrong. Please try again.', data?.error?.code, data?.error?.field);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('Cannot reach the server. Check your internet and try again.', 'OFFLINE');
  } finally {
    clearTimeout(timer);
  }
}
