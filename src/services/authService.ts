import { API_BASE_URL, API_TIMEOUT_MS, IS_LOCAL_API_IN_PRODUCTION } from '../config/api';
import { ApiError, apiRequest, type ApiEnvelope } from './apiClient';

/**
 * Resolves a loopback-matched base URL strictly for HttpOnly recovery-cookie calls
 * so SameSite=Lax cookies always transmit on both http://127.0.0.1:5173 and http://localhost:5173.
 */
function getCookieSafeApiBaseUrl(): string {
  try {
    const target = new URL(API_BASE_URL);
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') &&
      (target.hostname === '127.0.0.1' || target.hostname === 'localhost') &&
      target.hostname !== window.location.hostname
    ) {
      target.hostname = window.location.hostname;
    }
    return target.toString().replace(/\/+$/, '');
  } catch {
    return API_BASE_URL;
  }
}

async function recoveryRequest<T>(
  path: string,
  options: { method: 'GET' | 'POST'; body?: unknown }
): Promise<T> {
  if (IS_LOCAL_API_IN_PRODUCTION) {
    throw new ApiError(
      'Frontend API URL is not configured for production: VITE_API_BASE_URL is still pointing to localhost.',
      { code: 'MISCONFIGURED_API_URL', isNetworkError: true }
    );
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const res = await fetch(`${getCookieSafeApiBaseUrl()}${path}`, {
      method: options.method,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const ct = res.headers.get('content-type') ?? '';
    const payload = ct.includes('application/json') ? await res.json() : null;
    if (!res.ok) {
      const errorObj = (payload as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(
        errorObj?.message ?? `Request failed with status ${res.status}.`,
        { status: res.status, code: errorObj?.code ?? `HTTP_${res.status}` }
      );
    }
    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('Unable to reach the Krikbuzz Live API right now.', {
      code: 'NETWORK_ERROR',
      isNetworkError: true,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export type UserRole = 'FAN' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: UserRole;
  favoriteTeamCode: string;
  points: number;
  accuracy: number;
  streak: number;
  predictionsWon: number;
  predictionsTotal: number;
  badge: string | null;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

const SESSION_STORAGE_KEY = 'krikbuzz_live_auth_session_v2';

export const authService = {
  async signup(payload: {
    name: string;
    email: string;
    password: string;
    favoriteTeamCode?: string;
  }): Promise<AuthSession> {
    const response = await apiRequest<ApiEnvelope<AuthSession>>('/api/auth/signup', {
      method: 'POST',
      body: payload,
    });
    return response.data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthSession> {
    const response = await apiRequest<ApiEnvelope<AuthSession>>('/api/auth/login', {
      method: 'POST',
      body: payload,
    });
    return response.data;
  },

  async fetchMe(token: string): Promise<AuthUser> {
    const response = await apiRequest<ApiEnvelope<AuthUser>>('/api/auth/me', {
      method: 'GET',
      token,
    });
    return response.data;
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await apiRequest<ApiEnvelope<{ message: string }>>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: { email },
      }
    );
    return response.data;
  },

  async requestPasswordOtp(email: string): Promise<{
    message: string;
    expiresInSeconds: number;
  }> {
    const response = await recoveryRequest<
      ApiEnvelope<{ message: string; expiresInSeconds: number }>
    >('/api/auth/forgot-password/request-otp', {
      method: 'POST',
      body: { email },
    });
    return response.data;
  },

  async resendPasswordOtp(email: string): Promise<{
    message: string;
    expiresInSeconds: number;
  }> {
    const response = await recoveryRequest<
      ApiEnvelope<{ message: string; expiresInSeconds: number }>
    >('/api/auth/forgot-password/resend-otp', {
      method: 'POST',
      body: { email },
    });
    return response.data;
  },

  async verifyPasswordOtp(payload: {
    email: string;
    otp: string;
  }): Promise<{ verified: boolean; message: string }> {
    const response = await recoveryRequest<
      ApiEnvelope<{ verified: boolean; message: string }>
    >('/api/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: payload,
    });
    return response.data;
  },

  async checkRecoveryStatus(): Promise<{ verified: boolean }> {
    const response = await recoveryRequest<ApiEnvelope<{ verified: boolean }>>(
      '/api/auth/forgot-password/recovery-status',
      { method: 'GET' }
    );
    return response.data;
  },

  async changePasswordAfterOtp(payload: {
    password: string;
    confirmPassword: string;
  }): Promise<{ message: string }> {
    const response = await recoveryRequest<ApiEnvelope<{ message: string }>>(
      '/api/auth/forgot-password/change-password',
      {
        method: 'POST',
        body: payload,
      }
    );
    return response.data;
  },

  async cancelRecoverySession(): Promise<void> {
    await recoveryRequest('/api/auth/forgot-password/cancel-recovery', {
      method: 'POST',
    }).catch(() => undefined);
  },

  async validateResetToken(token: string): Promise<{ valid: boolean }> {
    const response = await apiRequest<ApiEnvelope<{ valid: boolean }>>(
      `/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`,
      {
        method: 'GET',
      }
    );
    return response.data;
  },

  async resetPassword(payload: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ message: string }> {
    const response = await apiRequest<ApiEnvelope<{ message: string }>>(
      '/api/auth/reset-password',
      {
        method: 'POST',
        body: payload,
      }
    );
    return response.data;
  },

  loadSession(): AuthSession | null {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed?.token && parsed?.user?.email) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  },

  saveSession(session: AuthSession): void {
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage failures
    }
  },

  clearSession(): void {
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  },
};
