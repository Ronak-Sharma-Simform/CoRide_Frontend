import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

// The store registers itself here (see store.ts), so this module never imports
// the store and there is no import cycle. Tokens are only ever kept in memory
// and sent in the Authorization header, never in a URL and never logged.
type AuthBridge = {
  getAccessToken: () => string | null;
  setAccessToken: (token: string) => void;
  onSessionExpired: () => void;
};

let bridge: AuthBridge | null = null;
export const registerAuthBridge = (next: AuthBridge): void => {
  bridge = next;
};

const baseURL = import.meta.env.VITE_BACKEND_URL;

const api = axios.create({ baseURL, withCredentials: true });
// A client without interceptors for the refresh call, so it cannot loop.
const refreshApi = axios.create({ baseURL, withCredentials: true });

// Auth endpoints that must never trigger a refresh and retry.
const NO_REFRESH_URLS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh-token",
  "/auth/logout",
  "/auth/resend-verify-email",
];

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// One refresh at a time: parallel 401s share the same request.
let refreshing: Promise<string> | null = null;
export const refreshAccessToken = (): Promise<string> => {
  refreshing ??= refreshApi
    .post<{ accessToken: string }>("/auth/refresh-token", {})
    .then((response) => {
      const token = response.data.accessToken;
      bridge?.setAccessToken(token);
      return token;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

api.interceptors.request.use((config) => {
  const token = bridge?.getAccessToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    const isAuthCall = NO_REFRESH_URLS.some((url) => original?.url === url);
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      isAuthCall
    ) {
      // Keep the AxiosError so callers can read error.response.data.
      return Promise.reject(error);
    }
    original._retry = true;
    try {
      const token = await refreshAccessToken();
      original.headers.set("Authorization", `Bearer ${token}`);
      return await api(original);
    } catch (refreshError) {
      // A refresh failure means the session is over; a retry failure is the
      // retried request's own error and is passed on unchanged.
      if (
        axios.isAxiosError(refreshError) &&
        refreshError.config?.url === "/auth/refresh-token"
      ) {
        bridge?.onSessionExpired();
      }
      return Promise.reject(refreshError);
    }
  },
);

export default api;
