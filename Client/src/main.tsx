import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import 'primereact/resources/themes/lara-light-green/theme.css';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import './index.css';
import './styles/landingTokens.css';
import axios from 'axios';
import { getSecurityHeaders } from './utils/securityHeaders';

// Disable React DevTools inspection hook in production builds
if (import.meta.env.PROD && typeof window !== 'undefined') {
  const hook = (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (hook && typeof hook === 'object') {
    for (const key of Object.keys(hook)) {
      if (key === 'renderers') {
        hook[key] = new Map();
      } else {
        hook[key] = typeof hook[key] === 'function' ? () => {} : null;
      }
    }
  }
}

axios.defaults.withCredentials = true;
Object.assign(axios.defaults.headers.common, getSecurityHeaders(false));

const backendUrl = import.meta.env.VITE_BACKEND_URL;

axios.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  Object.assign(config.headers, getSecurityHeaders(true));
  return config;
});

let refreshPromise: Promise<boolean> | null = null;
const SKIP_REFRESH_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/verify-otp',
  '/api/auth/google',
  '/api/auth/guest-login',
  '/api/auth/continue-login',
  '/api/delivery/login',
  '/api/delivery/register',
];

axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    if (status === 429) {
      const message = error.response.data?.message || 'Too many requests. Please try again after 15 minutes.';
      if ((window as any).showToast) {
        (window as any).showToast('error', 'Rate Limit Exceeded', message);
      } else {
        alert(message);
      }
      return Promise.reject(error);
    }

    const originalConfig = error.config;
    const reqUrl = String(originalConfig?.url || '');
    const shouldSkip = SKIP_REFRESH_PATHS.some((p) => reqUrl.includes(p));

    if (status === 401 && originalConfig && !originalConfig._retry && !shouldSkip && backendUrl) {
      originalConfig._retry = true;
      if (!refreshPromise) {
        refreshPromise = axios
          .post(`${backendUrl}/api/auth/refresh`, {}, { withCredentials: true })
          .then((res) => Boolean(res.data?.success))
          .catch(() => false)
          .finally(() => {
            refreshPromise = null;
          });
      }
      const refreshed = await refreshPromise;
      if (refreshed) {
        return axios(originalConfig);
      }
    }

    return Promise.reject(error);
  }
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </GoogleOAuthProvider>
  </React.StrictMode>
);
