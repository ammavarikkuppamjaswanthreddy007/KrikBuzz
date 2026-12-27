import { DEMO_CHAT_MESSAGES, DEMO_LEADERBOARD, DEMO_PREDICTIONS } from '../data/fanArena';
import { DEMO_MATCHES } from '../data/matches';
import type {
  ChatMessage,
  LeaderboardEntry,
  MatchFormat,
  MatchRecord,
  MatchStatus,
  OverPredictionState,
  PredictionPoll,
  RunBucket,
} from '../types/cricket';
import { ApiError, apiRequest, type ApiEnvelope } from './apiClient';

export type DataOrigin = 'API' | 'DEMO_FALLBACK';

const CACHE_TTL_MS = 15000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const matchListCache = new Map<string, CacheEntry<MatchesFetchResult>>();
const matchDetailCache = new Map<string, CacheEntry<MatchDetailFetchResult>>();
const inFlightList = new Map<string, Promise<MatchesFetchResult>>();
const inFlightDetail = new Map<string, Promise<MatchDetailFetchResult>>();

function isFresh<T>(entry: CacheEntry<T> | undefined): entry is CacheEntry<T> {
  return Boolean(entry && entry.expiresAt > Date.now());
}

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    provider: string;
    orm: string;
    connected: boolean;
  };
  dataMode: string;
}

export interface MatchesFetchResult {
  matches: MatchRecord[];
  source: DataOrigin;
  error?: string;
}

export interface MatchDetailFetchResult {
  match: MatchRecord | undefined;
  source: DataOrigin;
  error?: string;
  notFound?: boolean;
  aborted?: boolean;
}

export interface PredictionsFetchResult {
  polls: PredictionPoll[];
  source: DataOrigin;
  error?: string;
}

export interface LeaderboardFetchResult {
  entries: LeaderboardEntry[];
  source: DataOrigin;
  error?: string;
}

export interface ChatFetchResult {
  messages: ChatMessage[];
  source: DataOrigin;
  error?: string;
}

/**
 * Frontend API service backed by Express + SQLite (Prisma) with short-lived
 * in-memory caching, request deduplication, AbortSignal cancellation, and
 * transparent local DEMO fallback notices if the server is temporarily unreachable.
 */
export const matchService = {
  getCachedMatchById(id: string): MatchRecord | undefined {
    const cached = matchDetailCache.get(id);
    if (cached?.value.match) return cached.value.match;
    // Also check any cached list strictly matching THIS exact id/slug
    for (const entry of matchListCache.values()) {
      const found = entry.value.matches.find((m) => m.id === id || m.slug === id);
      if (found) return found;
    }
    return undefined;
  },

  invalidateCache(matchId?: string) {
    if (matchId) {
      matchDetailCache.delete(matchId);
    } else {
      matchDetailCache.clear();
    }
    matchListCache.clear();
  },

  async checkHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/api/health', { timeoutMs: 3000 });
  },

  async fetchMatches(options: {
    status?: MatchStatus | 'ALL';
    format?: MatchFormat | 'ALL';
    forceRefresh?: boolean;
    signal?: AbortSignal;
  } = {}): Promise<MatchesFetchResult> {
    const params = new URLSearchParams();
    if (options.status && options.status !== 'ALL') params.set('status', options.status);
    if (options.format && options.format !== 'ALL') params.set('format', options.format);
    const query = params.toString();
    const path = query ? `/api/matches?${query}` : '/api/matches';
    const cacheKey = path;

    if (!options.forceRefresh) {
      const cached = matchListCache.get(cacheKey);
      if (isFresh(cached)) return cached.value;
    }

    if (!options.signal && inFlightList.has(cacheKey)) {
      return inFlightList.get(cacheKey)!;
    }

    const promise = (async (): Promise<MatchesFetchResult> => {
      try {
        const response = await apiRequest<ApiEnvelope<MatchRecord[]>>(path, {
          signal: options.signal,
        });
        const list = Array.isArray(response.data) ? response.data : [];
        const result: MatchesFetchResult = { matches: list, source: 'API' };
        matchListCache.set(cacheKey, {
          value: result,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        // Prime each match's summary into detail cache under its own unique ID
        for (const m of list) {
          if (!isFresh(matchDetailCache.get(m.id))) {
            matchDetailCache.set(m.id, {
              value: { match: m, source: 'API' },
              expiresAt: Date.now() + 4000,
            });
          }
        }
        return result;
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ABORTED') {
          return { matches: [], source: 'API' };
        }
        const message =
          err instanceof Error ? err.message : 'Backend API is currently unavailable.';
        return {
          matches: this.filterMatches(options),
          source: 'DEMO_FALLBACK',
          error: `${message} Showing local DEMO fixtures instead.`,
        };
      } finally {
        inFlightList.delete(cacheKey);
      }
    })();

    if (!options.signal) {
      inFlightList.set(cacheKey, promise);
    }
    return promise;
  },

  async fetchMatchById(
    id: string,
    options: { forceRefresh?: boolean; signal?: AbortSignal } = {}
  ): Promise<MatchDetailFetchResult> {
    if (!options.forceRefresh) {
      const cached = matchDetailCache.get(id);
      if (isFresh(cached) && cached.value.match?.scorecards) {
        return cached.value;
      }
    }

    if (!options.signal && inFlightDetail.has(id)) {
      return inFlightDetail.get(id)!;
    }

    const isRealSportScore = id.startsWith('ss-');

    const promise = (async (): Promise<MatchDetailFetchResult> => {
      try {
        if (isRealSportScore) {
          const response = await apiRequest<ApiEnvelope<{ match: MatchRecord }>>(
            `/api/live-cricket/matches/${encodeURIComponent(id)}`,
            { signal: options.signal }
          );
          const realMatch = response.data?.match;
          const result: MatchDetailFetchResult = {
            match: realMatch,
            source: 'API',
          };
          if (realMatch?.id) {
            const entry = { value: result, expiresAt: Date.now() + 12000 };
            matchDetailCache.set(id, entry);
            matchDetailCache.set(realMatch.id, entry);
          }
          return result;
        }

        const response = await apiRequest<ApiEnvelope<MatchRecord>>(
          `/api/matches/${encodeURIComponent(id)}`,
          { signal: options.signal }
        );
        const result: MatchDetailFetchResult = {
          match: response.data,
          source: 'API',
        };
        if (response.data?.id) {
          const entry = { value: result, expiresAt: Date.now() + CACHE_TTL_MS };
          matchDetailCache.set(id, entry);
          matchDetailCache.set(response.data.id, entry);
        }
        return result;
      } catch (err) {
        if (err instanceof ApiError && err.code === 'ABORTED') {
          return { match: undefined, source: 'API', aborted: true };
        }
        const is404 =
          typeof err === 'object' &&
          err !== null &&
          'status' in err &&
          (err as { status?: number }).status === 404;

        if (is404 || isRealSportScore) {
          return {
            match: undefined,
            source: 'API',
            notFound: is404,
            error:
              err instanceof Error
                ? err.message
                : `Match "${id}" was not found.`,
          };
        }

        const message =
          err instanceof Error ? err.message : 'Backend API is currently unavailable.';
        return {
          match: this.getMatchById(id),
          source: 'DEMO_FALLBACK',
          error: `${message} Displaying local DEMO match data.`,
        };
      } finally {
        inFlightDetail.delete(id);
      }
    })();

    if (!options.signal) {
      inFlightDetail.set(id, promise);
    }
    return promise;
  },

  async fetchAllPredictions(token?: string | null): Promise<PredictionsFetchResult> {
    try {
      const response = await apiRequest<ApiEnvelope<PredictionPoll[]>>(
        '/api/predictions',
        { token }
      );
      return {
        polls: Array.isArray(response.data) ? response.data : [],
        source: 'API',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Backend API is unavailable.';
      return {
        polls: DEMO_PREDICTIONS,
        source: 'DEMO_FALLBACK',
        error: `${message} Showing local DEMO polls.`,
      };
    }
  },

  async fetchMatchPredictions(
    matchId: string,
    token?: string | null
  ): Promise<PredictionsFetchResult> {
    try {
      const response = await apiRequest<ApiEnvelope<PredictionPoll[]>>(
        `/api/matches/${encodeURIComponent(matchId)}/predictions`,
        { token }
      );
      return {
        polls: Array.isArray(response.data) ? response.data : [],
        source: 'API',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Backend API is unavailable.';
      return {
        polls: this.getPredictions(matchId),
        source: 'DEMO_FALLBACK',
        error: `${message} Showing local DEMO polls.`,
      };
    }
  },

  async submitPrediction(params: {
    matchId: string;
    pollId: string;
    selectedOptionId: string;
    token: string;
  }): Promise<PredictionPoll> {
    const response = await apiRequest<ApiEnvelope<PredictionPoll>>(
      `/api/matches/${encodeURIComponent(params.matchId)}/predictions`,
      {
        method: 'POST',
        token: params.token,
        body: {
          pollId: params.pollId,
          selectedOptionId: params.selectedOptionId,
        },
      }
    );
    return response.data;
  },

  async fetchMatchLeaderboard(
    matchId: string,
    timeframe: 'MATCH' | 'WEEKLY' | 'SEASON' = 'SEASON'
  ): Promise<LeaderboardFetchResult> {
    try {
      const response = await apiRequest<ApiEnvelope<LeaderboardEntry[]>>(
        `/api/matches/${encodeURIComponent(matchId)}/leaderboard?timeframe=${timeframe}`
      );
      return {
        entries: Array.isArray(response.data) ? response.data : [],
        source: 'API',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Backend API is unavailable.';
      return {
        entries: this.getLeaderboard(timeframe),
        source: 'DEMO_FALLBACK',
        error: `${message} Showing local DEMO standings.`,
      };
    }
  },

  async fetchMatchChat(matchId: string): Promise<ChatFetchResult> {
    try {
      const response = await apiRequest<ApiEnvelope<ChatMessage[]>>(
        `/api/matches/${encodeURIComponent(matchId)}/chat`
      );
      return {
        messages: Array.isArray(response.data) ? response.data : [],
        source: 'API',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Backend API is unavailable.';
      return {
        messages: this.getChatMessages(matchId),
        source: 'DEMO_FALLBACK',
        error: `${message} Showing local DEMO chat.`,
      };
    }
  },

  async postMatchChat(params: {
    matchId: string;
    text: string;
    token: string;
  }): Promise<ChatMessage> {
    const response = await apiRequest<ApiEnvelope<ChatMessage>>(
      `/api/matches/${encodeURIComponent(params.matchId)}/chat`,
      {
        method: 'POST',
        token: params.token,
        body: { text: params.text },
      }
    );
    return response.data;
  },

  async fetchOverPredictions(
    matchId: string,
    token?: string | null
  ): Promise<OverPredictionState> {
    const response = await apiRequest<ApiEnvelope<OverPredictionState>>(
      `/api/matches/${encodeURIComponent(matchId)}/over-predictions`,
      { token }
    );
    return response.data;
  },

  async submitOverPrediction(params: {
    matchId: string;
    overNumber: number;
    bucket: RunBucket;
    token: string;
  }): Promise<OverPredictionState> {
    const response = await apiRequest<
      ApiEnvelope<{ prediction: unknown; state: OverPredictionState }>
    >(`/api/matches/${encodeURIComponent(params.matchId)}/over-predictions`, {
      method: 'POST',
      token: params.token,
      body: {
        overNumber: params.overNumber,
        bucket: params.bucket,
      },
    });
    return response.data.state;
  },

  // Synchronous local DEMO fallbacks
  getAllMatches(): MatchRecord[] {
    return DEMO_MATCHES;
  },

  getFeaturedMatch(): MatchRecord {
    return DEMO_MATCHES.find((match) => match.featured) ?? DEMO_MATCHES[0];
  },

  getMatchById(id: string): MatchRecord | undefined {
    return DEMO_MATCHES.find((match) => match.id === id || match.slug === id);
  },

  getMatchesByStatus(status: MatchStatus): MatchRecord[] {
    return DEMO_MATCHES.filter((match) => match.status === status);
  },

  filterMatches(options: {
    status?: MatchStatus | 'ALL';
    format?: MatchFormat | 'ALL';
  }): MatchRecord[] {
    return DEMO_MATCHES.filter((match) => {
      if (options.status && options.status !== 'ALL' && match.status !== options.status) {
        return false;
      }
      if (options.format && options.format !== 'ALL' && match.format !== options.format) {
        return false;
      }
      return true;
    });
  },

  getPredictions(matchId?: string): PredictionPoll[] {
    if (!matchId) return DEMO_PREDICTIONS;
    return DEMO_PREDICTIONS.filter((poll) => poll.matchId === matchId);
  },

  getLeaderboard(timeframe: 'MATCH' | 'WEEKLY' | 'SEASON' = 'SEASON'): LeaderboardEntry[] {
    return DEMO_LEADERBOARD.filter((entry) => entry.timeframe === timeframe);
  },

  getChatMessages(matchId: string): ChatMessage[] {
    const specific = DEMO_CHAT_MESSAGES.filter((msg) => msg.matchId === matchId);
    return specific.length > 0 ? specific : DEMO_CHAT_MESSAGES.slice(0, 3);
  },
};
