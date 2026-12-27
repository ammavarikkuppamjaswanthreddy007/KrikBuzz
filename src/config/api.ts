const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

/**
 * Base URL for the Krikbuzz Live Express REST API.
 * Configured via VITE_API_BASE_URL in `.env` (defaults to local backend port 4000).
 */
export const API_BASE_URL = (rawBaseUrl && rawBaseUrl.length > 0
  ? rawBaseUrl
  : 'http://localhost:4000'
).replace(/\/+$/, '');

// Safely exceeds backend's 10s upstream SportScore fetch timeout
export const API_TIMEOUT_MS = 12000;
