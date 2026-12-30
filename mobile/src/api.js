import Constants from 'expo-constants';
import { File, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

// In development the phone talks to the computer that runs Expo, on port 4000.
// For the real app, set EXPO_PUBLIC_API_URL, for example https://api.yourapp.in/api/v1/user
function findServer() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv.endsWith('/api') ? `${fromEnv}/v1/user` : fromEnv;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';
  return `http://${host}:4000/api/v1/user`;
}
const SERVER = findServer();
const ORIGIN = SERVER.replace(/\/api(\/.*)?$/, '');

// Uploaded files are stored as paths on our server.
export const fileUrl = (url) => (url && url.startsWith('/') ? ORIGIN + url : url || '');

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

function webUpload(url, body, headers, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
    xhr.onerror = reject;
    xhr.send(body);
  });
}

export async function upload(asset, { token, onProgress = () => {} }) {
  const url = `${SERVER}/uploads?name=${encodeURIComponent(asset.fileName || '')}`;
  const headers = { 'Content-Type': 'application/octet-stream', Authorization: `Bearer ${token}` };
  let res;
  try {
    if (Platform.OS === 'web') {
      res = await webUpload(url, asset.file || (await (await fetch(asset.uri)).blob()), headers, onProgress);
    } else {
      res = await new File(asset.uri).upload(url, {
        httpMethod: 'POST',
        uploadType: UploadType.BINARY_CONTENT,
        headers,
        sessionType: 'foreground',
        onProgress: ({ bytesSent, totalBytes }) => totalBytes > 0 && onProgress(bytesSent / totalBytes),
      });
    }
  } catch {
    throw new ApiError('The upload stopped. Check your internet and try again.', 'OFFLINE');
  }
  let data = null;
  try { data = JSON.parse(res.body); } catch {}
  if (res.status >= 300 || !data) throw new ApiError(data?.error?.message || 'The upload failed. Please try again.', data?.error?.code);
  return data.media;
}
