import { API_BASE_URL, API_TIMEOUT_MS, IS_LOCAL_API_IN_PRODUCTION } from '../config/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly isNetworkError: boolean;

  constructor(
    message: string,
    options: { status?: number; code?: string; isNetworkError?: boolean } = {}
  ) {
    super(message);
    this.status = options.status ?? 0;
    this.code = options.code ?? 'API_ERROR';
    this.isNetworkError = options.isNetworkError ?? false;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, token, timeoutMs = API_TIMEOUT_MS, headers, signal: externalSignal, ...rest } = options;
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  if (IS_LOCAL_API_IN_PRODUCTION) {
    throw new ApiError(
      'Frontend API URL is not configured for production: VITE_API_BASE_URL is still pointing to localhost. Set VITE_API_BASE_URL to your Render HTTPS backend URL in Netlify and trigger a redeploy.',
      { code: 'MISCONFIGURED_API_URL', isNetworkError: true }
    );
  }
  const method = (rest.method ?? 'GET').toUpperCase();
  const maxRetries = method === 'GET' ? 2 : 0;
  const retryDelays = [400, 1000];

  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          ...rest,
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...headers,
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });

        const contentType = response.headers.get('content-type') ?? '';
        const isJson = contentType.includes('application/json');
        const payload = isJson ? ((await response.json()) as unknown) : null;

        if (!response.ok) {
          const errorObj = (payload as { error?: { code?: string; message?: string } } | null)?.error;
          throw new ApiError(
            errorObj?.message ?? `Request failed with status ${response.status}.`,
            {
              status: response.status,
              code: errorObj?.code ?? `HTTP_${response.status}`,
            }
          );
        }

        return payload as T;
      } catch (err) {
        // Never retry HTTP 4xx/5xx API responses or caller aborts
        if (err instanceof ApiError) throw err;
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (externalSignal?.aborted) {
            throw new ApiError('Request cancelled.', { code: 'ABORTED' });
          }
          if (timedOut || attempt >= maxRetries) {
            throw new ApiError(
              `Backend API request timed out (${API_BASE_URL}).`,
              { code: 'TIMEOUT', isNetworkError: true }
            );
          }
        }
        if (attempt < maxRetries && !externalSignal?.aborted && !timedOut) {
          const delay = retryDelays[attempt] ?? 800;
          await new Promise((resolve) => window.setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(
          `Unable to reach the Krikbuzz Live API at ${API_BASE_URL}.`,
          { code: 'NETWORK_ERROR', isNetworkError: true }
        );
      }
    }
    throw new ApiError(
      `Unable to reach the Krikbuzz Live API at ${API_BASE_URL}.`,
      { code: 'NETWORK_ERROR', isNetworkError: true }
    );
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
