import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Always resolve backend/.env relative to this module, regardless of process cwd.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath });

const isProduction = process.env.NODE_ENV === 'production';

const rawPort = process.env.PORT ?? '4000';
const port = Number.parseInt(rawPort, 10);
if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT environment variable: "${rawPort}"`);
}

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin.toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

const rawCorsOrigins =
  process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173';
const corsOrigins = Array.from(
  new Set(rawCorsOrigins.split(',').map(normalizeOrigin).filter(Boolean))
);

export function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true;
  return corsOrigins.includes(normalizeOrigin(origin));
}

const envJwtSecret = process.env.JWT_SECRET?.trim();
if (isProduction && !envJwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

const DEV_FALLBACK_JWT_SECRET = 'krikbuzz-live-local-dev-only-change-before-deploy';

if (!envJwtSecret && !isProduction) {
  console.warn(
    '[config] JWT_SECRET not set; using local development fallback secret. Set JWT_SECRET in backend/.env.'
  );
}

const geminiApiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
const newsApiKey = process.env.NEWS_API_KEY?.trim() ?? '';
const cricketDataApiKey = process.env.CRICKETDATA_API_KEY?.trim() ?? '';
const cricketDataDailyLimit = Math.max(
  1,
  Number.parseInt(process.env.CRICKETDATA_DAILY_LIMIT ?? '90', 10) || 90
);

// Gmail SMTP configuration (primary) + optional generic SMTP fallback
const gmailUser = process.env.GMAIL_USER?.trim() ?? '';
const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD?.trim() ?? '').replace(/\s+/g, '');
const appBaseUrl = (process.env.APP_BASE_URL?.trim() || corsOrigins[0] || 'http://localhost:5173').replace(/\/+$/, '');
const smtpHost = process.env.SMTP_HOST?.trim() ?? '';
const smtpPort = Number.parseInt(process.env.SMTP_PORT?.trim() || '587', 10) || 587;
const smtpSecure = process.env.SMTP_SECURE?.trim().toLowerCase() === 'true' || smtpPort === 465;
const smtpUser = process.env.SMTP_USER?.trim() ?? '';
const smtpPass = process.env.SMTP_PASS?.trim() ?? '';
const smtpFrom = process.env.SMTP_FROM?.trim() || gmailUser || smtpUser || 'no-reply@krikbuzz.live';

export const env = {
  envPath,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction,
  port,
  corsOrigins,
  jwtSecret: envJwtSecret ?? DEV_FALLBACK_JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  geminiApiKey,
  geminiModel,
  newsApiKey,
  cricketDataApiKey,
  cricketDataDailyLimit,
  gmailUser,
  gmailAppPassword,
  appBaseUrl,
  smtpHost,
  smtpPort,
  smtpSecure,
  smtpUser,
  smtpPass,
  smtpFrom,
} as const;
