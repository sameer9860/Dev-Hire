import axios from 'axios';
import { setCookie, deleteCookie } from '@/lib/cookies';
import { toast } from 'sonner';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api',
});

let refreshPromise: Promise<string | null> | null = null;
let isRedirectingToLogin = false;

function clearAuthTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  deleteCookie('access_token');
  deleteCookie('refresh_token');
}

function isPublicPath(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/jobs') ||
    pathname.startsWith('/contact') ||
    pathname.startsWith('/privacy-policy') ||
    pathname.startsWith('/terms-and-conditions') ||
    pathname.startsWith('/profile/')
  );
}

// Attach token to every request automatically
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Auto-refresh token on 401 (deduplicated across concurrent requests)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const refresh = typeof window !== 'undefined' ? localStorage.getItem('refresh_token') : null;

      if (refresh) {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${api.defaults.baseURL}/auth/token/refresh/`, { refresh })
            .then((res) => {
              const newAccess: string | undefined = res.data?.access;
              if (!newAccess) return null;
              localStorage.setItem('access_token', newAccess);
              setCookie('access_token', newAccess, 30 * 24 * 60 * 60);
              return newAccess;
            })
            .catch(() => null)
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        if (newAccessToken) {
          original.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(original);
        }
      }

      // Refresh token missing or expired/invalid — clear stale tokens so dead Bearer headers stop firing
      clearAuthTokens();

      // If this was a public GET (e.g. /jobs/), retry anonymously without the stale Authorization header
      const urlPath = String(original.url || '');
      if (
        String(original.method || 'get').toLowerCase() === 'get' &&
        (urlPath.startsWith('/jobs') || urlPath.startsWith('/auth/public-profile'))
      ) {
        if (original.headers) {
          delete original.headers.Authorization;
        }
        return api(original);
      }

      if (typeof window !== 'undefined' && !isPublicPath(window.location.pathname) && !isRedirectingToLogin) {
        isRedirectingToLogin = true;
        toast.error('Your session has expired. Redirecting to login page...');
        setTimeout(() => {
          window.location.href = '/login';
        }, 1500);
      }
    }
    return Promise.reject(error);
  }
);

export { api };
export default api;