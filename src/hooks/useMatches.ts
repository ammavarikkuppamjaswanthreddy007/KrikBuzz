import { useCallback, useEffect, useState } from 'react';
import { matchService, type DataOrigin } from '../services/matchService';
import type { MatchFormat, MatchRecord, MatchStatus } from '../types/cricket';

export function useMatches(options: {
  status?: MatchStatus | 'ALL';
  format?: MatchFormat | 'ALL';
} = {}) {
  const status = options.status ?? 'ALL';
  const format = options.format ?? 'ALL';

  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [source, setSource] = useState<DataOrigin>('DEMO_FALLBACK');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [nonce, setNonce] = useState(0);

  const refetch = useCallback(() => {
    matchService.invalidateCache();
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);

    matchService
      .fetchMatches({ status, format, forceRefresh: nonce > 0, signal: controller.signal })
      .then((result) => {
        if (cancelled || controller.signal.aborted) return;
        setMatches(result.matches);
        setSource(result.source);
        setError(result.error ?? null);
      })
      .finally(() => {
        if (!cancelled && !controller.signal.aborted) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [status, format, nonce]);

  return { matches, source, error, loading, refetch };
}

export function useMatchById(matchId?: string) {
  const targetId = matchId ?? matchService.getFeaturedMatch().id;
  const [match, setMatch] = useState<MatchRecord | undefined>(() =>
    matchService.getCachedMatchById(targetId)
  );
  const [source, setSource] = useState<DataOrigin>('API');
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(
    () => !matchService.getCachedMatchById(targetId)
  );
  const [nonce, setNonce] = useState(0);

  const refetch = useCallback(() => {
    matchService.invalidateCache(targetId);
    setNonce((n) => n + 1);
  }, [targetId]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    // Immediately swap to THIS exact match's cached summary (or undefined) so stale scores from another match never flash
    const cached = matchService.getCachedMatchById(targetId);
    setMatch(cached);
    setLoading(!cached);
    setError(null);
    setNotFound(false);

    matchService
      .fetchMatchById(targetId, {
        forceRefresh: nonce > 0,
        signal: controller.signal,
      })
      .then((result) => {
        if (cancelled || controller.signal.aborted || result.aborted) return;
        setMatch(result.match);
        setSource(result.source);
        setNotFound(Boolean(result.notFound));
        setError(result.error ?? null);
      })
      .finally(() => {
        if (!cancelled && !controller.signal.aborted) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [targetId, nonce]);

  return { match, source, error, notFound, loading, refetch };
}
