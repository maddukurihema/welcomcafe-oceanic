import axios from 'axios';

let tokenGetter: (() => Promise<string | null>) | null = null;
let guestSessionKey: string | null = null;

export function setAuthTokenGetter(fn: () => Promise<string | null>) {
  tokenGetter = fn;
}

export function getGuestSessionKey(): string {
  if (!guestSessionKey) {
    guestSessionKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `guest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return guestSessionKey;
}

export const api = axios.create({
  baseURL: '/api',
  timeout: 20000,
});

api.interceptors.request.use(async (config) => {
  config.headers['x-guest-session'] = getGuestSessionKey();
  if (tokenGetter) {
    const token = await tokenGetter();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 429 || err?.response?.data?.error?.status === 'RESOURCE_EXHAUSTED') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    return Promise.reject(err);
  }
);
