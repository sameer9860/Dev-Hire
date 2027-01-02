import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import api from '@/lib/api';
import type { User, LoginRequest, LoginResponse, RegisterRequest } from '@/types/api';
import { useRouter } from 'next/navigation';
import { setCookie, deleteCookie } from '@/lib/cookies';
import { toast } from 'sonner';

export function useMe() {
  // Defer localStorage until after mount so SSR HTML matches the first client render.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const hasToken = ready && !!localStorage.getItem('access_token');

  const query = useQuery<User>({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await api.get('/auth/me/');
      return data;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: false,
    enabled: hasToken,
  });

  return {
    ...query,
    isLoading: !ready || query.isLoading,
  };
}

export function useLogin() {
  const router = useRouter();
  return useMutation<LoginResponse, Error, LoginRequest>({
    mutationFn: async (credentials) => {
      const { data } = await api.post('/auth/login/', credentials);
      return data;
    },
    onSuccess: (data, variables) => {
      localStorage.setItem('access_token', data.access);
      localStorage.setItem('refresh_token', data.refresh);
      
      // Store in cookies for server-side Next.js middleware (30 days)
      const MAX_AGE = 30 * 24 * 60 * 60;
      setCookie('access_token', data.access, MAX_AGE);
      setCookie('refresh_token', data.refresh, MAX_AGE);
      
      const username = data?.username || variables?.username;
      toast.success(username ? `Welcome back, ${username}! Signed in successfully.` : "Welcome back! Signed in successfully.");
      const next = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('next')
        : null;
      router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/jobs');
    },
    onError: (error: any) => {
      const responseData = error.response?.data;
      if (!responseData?.inactive_verification_required) {
        const errMsg = responseData?.detail || responseData?.non_field_errors?.[0] || error.message || "Failed to sign in.";
        toast.error(errMsg);
      }
    }
  });
}

export function useReactivateVerifyOTP() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: { email: string; otp: string }) => {
      const { data } = await api.post('/auth/reactivate/verify-otp/', payload);
      return data;
    },
    onSuccess: (data) => {
      localStorage.setItem('access_token', data.access);
      localStorage.setItem('refresh_token', data.refresh);

      const MAX_AGE = 30 * 24 * 60 * 60;
      setCookie('access_token', data.access, MAX_AGE);
      setCookie('refresh_token', data.refresh, MAX_AGE);

      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success(data.detail || "Account reactivated! Welcome back.");
      router.push('/jobs');
    },
    onError: (error: any) => {
      const errMsg = error.response?.data?.detail || "Failed to verify OTP code.";
      toast.error(errMsg);
    },
  });
}

export function useReactivateRequestOTP() {
  return useMutation({
    mutationFn: async (payload: { email: string }) => {
      const { data } = await api.post('/auth/reactivate/request-otp/', payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(data.detail || "Verification code sent to your email.");
    },
    onError: (error: any) => {
      const errMsg = error.response?.data?.detail || "Failed to send verification code.";
      toast.error(errMsg);
    },
  });
}

export function useRegister() {
  const router = useRouter();
  return useMutation<any, Error, RegisterRequest>({
    mutationFn: async (userData) => {
      const { data } = await api.post('/auth/register/', userData);
      return data;
    },
    onSuccess: (data) => {
      if (data?.otp_required) {
        // Developer manual registration — redirect to OTP verification
        const email = encodeURIComponent(data.email || '');
        router.push(`/register/developer/verify-otp?email=${email}`);
        return;
      }
      toast.success(`Account for ${data.username} created successfully!`);
      router.push('/login');
    },
    onError: (error: any) => {
      const data = error.response?.data;
      let errMsg = "Registration failed.";
      if (data) {
        if (typeof data === 'string') {
          errMsg = data;
        } else if (data.username) {
          errMsg = `Username error: ${data.username.join(' ')}`;
        } else if (data.email) {
          errMsg = `Email error: ${data.email.join(' ')}`;
        } else if (data.detail) {
          errMsg = data.detail;
        } else {
          errMsg = Object.values(data).flat().join(' ');
        }
      } else {
        errMsg = error.message;
      }
      toast.error(errMsg);
    }
  });
}

export function useVerifyRegistrationOTP() {
  const router = useRouter();
  return useMutation<any, Error, { email: string; otp: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/verify-registration-otp/', payload);
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Welcome to DevHire, ${data.username}! Your account is now active.`);
      router.push('/login');
    },
    onError: (error: any) => {
      const msg = error.response?.data?.detail || 'Verification failed. Please try again.';
      toast.error(msg);
    },
  });
}

export function useResendRegistrationOTP() {
  return useMutation<any, Error, { email: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/resend-registration-otp/', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('A new verification code has been sent to your email.');
    },
    onError: (error: any) => {
      const msg = error.response?.data?.detail || 'Failed to resend code. Please try again.';
      toast.error(msg);
    },
  });
}

export type UsernameCheckResult = {
  available: boolean;
  username?: string;
  detail?: string;
  suggestions: string[];
};

export type AvailabilityCheckResult = {
  available: boolean;
  detail?: string;
  email?: string;
  company_name?: string;
  company_website?: string;
};

function useDebouncedValue(value: string, delay = 400) {
  const cleaned = value.trim();
  const [debounced, setDebounced] = useState(cleaned);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(cleaned), delay);
    return () => clearTimeout(t);
  }, [cleaned, delay]);

  return debounced;
}

export function useCheckUsername(username: string) {
  const debounced = useDebouncedValue(username);
  const enabled = debounced.length >= 3 && !/\s/.test(debounced);

  return useQuery<UsernameCheckResult>({
    queryKey: ['check-username', debounced],
    queryFn: async () => {
      const { data } = await api.get('/auth/check-username/', {
        params: { username: debounced },
      });
      return data;
    },
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useCheckEmail(email: string) {
  const debounced = useDebouncedValue(email);
  const enabled = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(debounced);

  return useQuery<AvailabilityCheckResult>({
    queryKey: ['check-email', debounced],
    queryFn: async () => {
      const { data } = await api.get('/auth/check-email/', {
        params: { email: debounced },
      });
      return data;
    },
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useCheckCompanyName(companyName: string) {
  const debounced = useDebouncedValue(companyName);
  const enabled = debounced.length >= 1 && !/\s/.test(debounced);

  return useQuery<AvailabilityCheckResult>({
    queryKey: ['check-company-name', debounced],
    queryFn: async () => {
      const { data } = await api.get('/auth/check-company-name/', {
        params: { company_name: debounced },
      });
      return data;
    },
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useCheckCompanyWebsite(website: string) {
  const debounced = useDebouncedValue(website);
  const enabled = debounced.length >= 4 && !/\s/.test(debounced) && /[.]/.test(debounced);

  return useQuery<AvailabilityCheckResult>({
    queryKey: ['check-company-website', debounced],
    queryFn: async () => {
      const { data } = await api.get('/auth/check-company-website/', {
        params: { company_website: debounced },
      });
      return data;
    },
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

function extractApiError(error: any, fallback: string) {
  const data = error.response?.data;
  if (!data) return error.message || fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
  const first = Object.values(data).flat()[0];
  return typeof first === 'string' ? first : fallback;
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation<
    { detail: string },
    Error,
    { current_password: string; new_password: string; new_password2: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/change-password/', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activity-log'] });
      toast.success('Password updated successfully.');
    },
    onError: (error: any) => {
      toast.error(extractApiError(error, 'Failed to change password.'));
    },
  });
}

export function useDeleteAccount() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { password: string }>({
    mutationFn: async (payload) => {
      await api.delete('/auth/delete-account/', { data: payload });
    },
    onSuccess: () => {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      deleteCookie('access_token');
      deleteCookie('refresh_token');
      queryClient.clear();
      toast.success('Your account has been deleted.');
      router.push('/register');
    },
    onError: (error: any) => {
      toast.error(extractApiError(error, 'Failed to delete account.'));
    },
  });
}

export function useChangeEmailRequest() {
  return useMutation<{ detail: string }, Error, { new_email: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/change-email/request/', payload);
      return data;
    },
    onError: (error: any) => {
      toast.error(extractApiError(error, 'Failed to request email change.'));
    },
  });
}

export function useChangeEmailVerifyOTP() {
  return useMutation<{ detail: string; verification_token: string }, Error, { new_email: string; otp: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/change-email/verify-otp/', payload);
      return data;
    },
    onError: (error: any) => {
      toast.error(extractApiError(error, 'Failed to verify email change code.'));
    },
  });
}

export function useChangeEmailConfirm() {
  const queryClient = useQueryClient();
  return useMutation<{ detail: string }, Error, { new_email: string; verification_token: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/change-email/confirm/', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Email updated successfully.');
    },
    onError: (error: any) => {
      toast.error(extractApiError(error, 'Failed to confirm email change.'));
    },
  });
}

export function usePasswordResetRequest() {
  return useMutation<{ detail: string }, Error, { email: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/password-reset/', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('A 6-digit verification code has been sent to your email.');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.detail || 'Failed to request verification code.');
    },
  });
}

export function usePasswordResetVerifyOTP() {
  return useMutation<{ detail: string; reset_token: string }, Error, { email: string; otp: string }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/password-reset-verify-otp/', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Code verified! Set your new password.');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.detail || 'Failed to verify OTP code.');
    },
  });
}

export function usePasswordResetConfirm() {
  const router = useRouter();
  return useMutation<
    { detail: string },
    Error,
    { email?: string; reset_token?: string; uid?: string; token?: string; new_password: string; new_password2: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post('/auth/password-reset-confirm/', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Password reset successful. You can now sign in.');
      router.push('/login');
    },
    onError: (error: any) => {
      const data = error.response?.data;
      const fieldError = data?.new_password;
      const msg = Array.isArray(fieldError)
        ? fieldError.join(' ')
        : typeof fieldError === 'string'
          ? fieldError
          : data?.detail || 'Failed to reset password.';
      toast.error(msg);
    },
  });
}
