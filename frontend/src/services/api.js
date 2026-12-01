import axios from 'axios';

// Keep JWT token strictly in JavaScript memory (never in localStorage or sessionStorage)
let inMemoryToken = null;
let unauthorizedHandler = null;

export function setAuthToken(token) {
  inMemoryToken = token || null;
}

export function clearAuthToken() {
  inMemoryToken = null;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/me');

    if (status === 401 && !isAuthEndpoint && typeof unauthorizedHandler === 'function') {
      clearAuthToken();
      unauthorizedHandler();
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.status === 502 && !error?.response?.data?.message) {
    return 'Cannot reach the backend API server (502). Ensure the backend is running on port 5000.';
  }
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export default api;
