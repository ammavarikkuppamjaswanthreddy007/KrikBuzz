const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

/**
 * Base URL for the Krikbuzz Live Express REST API.
 * Configured via VITE_API_BASE_URL in `.env` (or Netlify environment variables in production).
 */
export const API_BASE_URL = (rawBaseUrl && rawBaseUrl.length > 0
  ? rawBaseUrl
  : 'http://localhost:4000'
).replace(/\/+$/, '');

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

const isBrowserRemote =
  typeof window !== 'undefined' && !isLoopbackHost(window.location.hostname);

const isApiLoopback = (() => {
  try {
    return isLoopbackHost(new URL(API_BASE_URL).hostname);
  } catch {
    return false;
  }
})();

/**
 * True when a deployed non-localhost frontend was built without a production
 * VITE_API_BASE_URL and is therefore still trying to contact localhost.
 */
export const IS_LOCAL_API_IN_PRODUCTION = isBrowserRemote && isApiLoopback;

// Allow extra headroom for Render Free cold starts (30-60s) on remote HTTPS APIs
export const API_TIMEOUT_MS = isApiLoopback ? 12000 : 45000;
