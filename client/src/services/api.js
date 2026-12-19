import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Intercept 401 responses outside auth endpoints so session expiry redirects cleanly.
let onUnauthorized = null;
export function registerUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/me') ||
      url.includes('/auth/logout');

    if (status === 401 && !isAuthRoute && typeof onUnauthorized === 'function') {
      onUnauthorized();
    }

    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred while communicating with the server.';
    const enhanced = new Error(message);
    enhanced.status = status;
    enhanced.code = error.response?.data?.code;
    enhanced.details = error.response?.data?.details || null;
    enhanced.original = error;
    return Promise.reject(enhanced);
  }
);
