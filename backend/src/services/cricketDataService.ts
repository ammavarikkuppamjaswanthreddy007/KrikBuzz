import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

const BASE_URL = 'https://api.cricapi.com/v1';
const MATCHES_CACHE_TTL_MS = 60_000; // 60s cache to protect 100 hits/day free tier
const DETAIL_CACHE_TTL_MS = 300_000; // 5m cache for match info / scorecards

interface CacheEntry<T> {
  value: T;
  fetchedAt: string;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
let hitDayUtc = new Date().toISOString().slice(0, 10);
let hitsUsedToday = 0;

function ensureDayCounter() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== hitDayUtc) {
    hitDayUtc = today;
    hitsUsedToday = 0;
  }
}

export interface RealMatchSummary {
  id: string;
  name: string;
  matchType: string;
  status: string;
  venue: string;
  date: string;
  dateTimeGMT: string;
  teams: string[];
  score: { r: number; w: number; o: number; inning: string }[];
  matchStarted: boolean;
  matchEnded: boolean;
  seriesId?: string;
}

interface CricApiEnvelope<T> {
  apikey?: string;
  status?: string;
  reason?: string;
  data?: T;
  info?: {
    hitsToday?: number;
    hitsLimit?: number;
  };
}

async function fetchCricApi<T>(
  endpoint: string,
  params: Record<string, string> = {},
  ttlMs = MATCHES_CACHE_TTL_MS
): Promise<{ data: T; cached: boolean; fetchedAt: string }> {
  if (!env.cricketDataApiKey) {
    throw new AppError(
      'Real Cricket API is not configured yet. Add a free CRICKETDATA_API_KEY (from cricketdata.org — 100 free hits/day, no card required) to backend/.env and restart the server.',
      503,
      'CRICKETDATA_NOT_CONFIGURED'
    );
  }

  ensureDayCounter();
  const cacheKey = `${endpoint}?${new URLSearchParams(params).toString()}`;
  const existing = cache.get(cacheKey) as CacheEntry<T> | undefined;
  if (existing && existing.expiresAt > Date.now()) {
    return {
      data: existing.value,
      cached: true,
      fetchedAt: existing.fetchedAt,
    };
  }

  if (hitsUsedToday >= env.cricketDataDailyLimit) {
    if (existing) {
      return {
        data: existing.value,
        cached: true,
        fetchedAt: existing.fetchedAt,
      };
    }
    throw new AppError(
      `Daily free-tier API guard limit (${env.cricketDataDailyLimit} hits) reached. Serving DEMO mode until UTC midnight.`,
      429,
      'CRICKETDATA_DAILY_LIMIT'
    );
  }

  const query = new URLSearchParams({
    apikey: env.cricketDataApiKey,
    ...params,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`${BASE_URL}/${endpoint}?${query.toString()}`, {
      signal: controller.signal,
    });
    hitsUsedToday += 1;

    if (!res.ok) {
      throw new AppError(
        `CricketData API returned HTTP ${res.status}.`,
        502,
        'CRICKETDATA_UPSTREAM_ERROR'
      );
    }

    const payload = (await res.json()) as CricApiEnvelope<T>;
    if (payload.status !== 'success' || payload.data === undefined) {
      throw new AppError(
        payload.reason
          ? `CricketData API error: ${payload.reason}`
          : 'CricketData API returned an unexpected payload.',
        502,
        'CRICKETDATA_INVALID_PAYLOAD'
      );
    }

    // Sync local counter with provider header if returned
    if (typeof payload.info?.hitsToday === 'number') {
      hitsUsedToday = Math.max(hitsUsedToday, payload.info.hitsToday);
    }

    const fetchedAt = new Date().toISOString();
    cache.set(cacheKey, {
      value: payload.data,
      fetchedAt,
      expiresAt: Date.now() + ttlMs,
    });

    return { data: payload.data, cached: false, fetchedAt };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      'Unable to reach CricketData.org right now. Falling back cleanly to DEMO mode.',
      502,
      'CRICKETDATA_NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

export const cricketDataService = {
  getStatus() {
    ensureDayCounter();
    return {
      configured: Boolean(env.cricketDataApiKey),
      provider: 'cricketdata.org (CricAPI Free Tier)',
      plan: 'Lifetime Free (100 hits/day, $0/month)',
      dailyGuardLimit: env.cricketDataDailyLimit,
      hitsUsedToday,
      cacheTtlSeconds: {
        currentMatches: MATCHES_CACHE_TTL_MS / 1000,
        matchDetail: DETAIL_CACHE_TTL_MS / 1000,
      },
      dataMode: env.cricketDataApiKey ? 'REAL_API_READY' : 'DEMO_ONLY',
      limitations: [
        'Free tier capped at 100 API hits/day (cached 60s for list, 5m for detail)',
        'Near-live updates (~1 minute latency); not instant ball-by-ball push',
        'No ball-by-ball narrative text commentary on basic free endpoints',
      ],
    };
  },

  async getCurrentMatches() {
    const { data, cached, fetchedAt } = await fetchCricApi<RealMatchSummary[]>(
      'currentMatches',
      { offset: '0' },
      MATCHES_CACHE_TTL_MS
    );

    const safeMatches = Array.isArray(data)
      ? data.map((m) => ({
          id: String(m.id ?? ''),
          name: String(m.name ?? 'Untitled Match'),
          matchType: String(m.matchType ?? 'unknown').toUpperCase(),
          status: String(m.status ?? 'Status unavailable'),
          venue: m.venue ? String(m.venue) : 'Not available',
          date: m.date ? String(m.date) : 'Not available',
          dateTimeGMT: m.dateTimeGMT ? String(m.dateTimeGMT) : '',
          teams: Array.isArray(m.teams) ? m.teams.map(String) : [],
          score: Array.isArray(m.score)
            ? m.score.map((s) => ({
                r: Number(s.r ?? 0),
                w: Number(s.w ?? 0),
                o: Number(s.o ?? 0),
                inning: String(s.inning ?? ''),
              }))
            : [],
          matchStarted: Boolean(m.matchStarted),
          matchEnded: Boolean(m.matchEnded),
          seriesId: m.seriesId ? String(m.seriesId) : undefined,
        }))
      : [];

    return {
      dataMode: 'REAL_API',
      provider: 'cricketdata.org',
      attribution: 'Live cricket data provided by CricketData.org (Free Tier)',
      cached,
      fetchedAt,
      matches: safeMatches,
    };
  },

  async getMatchDetail(matchId: string) {
    const { data, cached, fetchedAt } = await fetchCricApi<Record<string, unknown>>(
      'match_info',
      { id: matchId },
      DETAIL_CACHE_TTL_MS
    );
    return {
      dataMode: 'REAL_API',
      provider: 'cricketdata.org',
      cached,
      fetchedAt,
      match: data,
    };
  },
};
