const KEY = 'admin_token';
export const getToken = () => sessionStorage.getItem(KEY);
export const setToken = (t) => (t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY));

export async function call(method, path, body) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`/api/v1/admin${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const err = new Error(data?.error?.message || 'Cannot reach the server. Is it running?');
    err.field = data?.error?.field;
    err.code = data?.error?.code;
    throw err;
  }
  return data;
}
