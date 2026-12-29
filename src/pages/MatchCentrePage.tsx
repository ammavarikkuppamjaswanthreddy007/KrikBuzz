import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  LayoutList,
  MapPin,
  MessageSquare,
  Radio,
  Shield,
  Target,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BallChip } from '../components/common/BallChip';
import {
  BackendNoticeBanner,
  EmptyStatePanel,
  HeroMatchSkeleton,
} from '../components/common/StateFeedback';
import { FormatTag, StatusBadge } from '../components/common/StatusBadge';
import { TeamBadge } from '../components/common/TeamBadge';
import { PlayerLink } from '../components/common/PlayerLink';
import { AiMatchAnalysisCard } from '../components/match-centre/AiMatchAnalysisCard';
import {
  CentralDeliveryEvent,
  type LiveDeliveryFlash,
  type ScoreChangeFlash,
} from '../components/match-centre/CentralDeliveryEvent';
import { FanZoneCard } from '../components/match/FanZoneCard';
import { CommentaryView } from '../components/match-centre/CommentaryView';
import { MatchHighlights } from '../components/match-centre/MatchHighlights';
import { MatchPulse } from '../components/match-centre/MatchPulse';
import { MatchStatsView } from '../components/match-centre/MatchStatsView';
import { MatchWinCelebration } from '../components/match-centre/MatchWinCelebration';
import { MomentumTracker } from '../components/match-centre/MomentumTracker';
import { NextOverPredictor } from '../components/match-centre/NextOverPredictor';
import { ScorecardView } from '../components/match-centre/ScorecardView';
import { UpcomingMatchPreview } from '../components/match-centre/UpcomingMatchPreview';
import { FanChatPanel } from '../components/match/FanChatPanel';
import { FanStreakBanner } from '../components/match/FanStreakBanner';
import { LeaderboardTable } from '../components/match/LeaderboardTable';
import { PredictionCard } from '../components/match/PredictionCard';
import { WinProbabilityBar } from '../components/match/WinProbabilityBar';
import { useAuth } from '../contexts/AuthContext';
import { useMatchById } from '../hooks/useMatches';
import { getRealtimeSocket } from '../realtime/socketClient';
import { matchService } from '../services/matchService';
import type { LeaderboardEntry, MatchRecord, PredictionPoll } from '../types/cricket';
import {
  evaluateMatchCelebration,
  markCelebratedMatch,
  type MatchCelebrationData,
  type MatchCompletedEventPayload,
} from '../utils/matchCelebration';

type MatchTab =
  | 'overview'
  | 'scorecard'
  | 'commentary'
  | 'stats'
  | 'predictions'
  | 'leaderboard'
  | 'chat';

const TAB_ITEMS: { id: MatchTab; label: string; icon: typeof Radio }[] = [
  { id: 'overview', label: 'Overview', icon: Radio },
  { id: 'scorecard', label: 'Scorecard', icon: LayoutList },
  { id: 'commentary', label: 'Commentary', icon: MessageSquare },
  { id: 'stats', label: 'Statistics', icon: BarChart3 },
  { id: 'predictions', label: 'Predictions', icon: Target },
  { id: 'leaderboard', label: 'Fan Leaderboard', icon: Trophy },
  { id: 'chat', label: 'Fan Zone & Chat', icon: MessageSquare },
];

function normalizeTab(raw: string | null): MatchTab {
  if (raw === 'live') return 'overview';
  if (raw && TAB_ITEMS.some((t) => t.id === raw)) return raw as MatchTab;
  return 'overview';
}

interface MatchCentrePageProps {
  matchIdOverride?: string;
  initialTab?: MatchTab;
}

export function MatchCentrePage({ matchIdOverride, initialTab }: MatchCentrePageProps) {
  const params = useParams<{ matchId: string }>();
  const resolvedMatchId = matchIdOverride ?? params.matchId;
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, token, refreshProfile } = useAuth();
  const [lbTimeframe, setLbTimeframe] = useState<'MATCH' | 'WEEKLY' | 'SEASON'>('MATCH');

  const { match: initialMatch, source, error, notFound, loading, refetch } =
    useMatchById(resolvedMatchId);

  // Live match state strictly bound to THIS resolvedMatchId (prevents cross-match flashing)
  const [liveMatch, setLiveMatch] = useState<MatchRecord | undefined>(undefined);
  const [wsState, setWsState] = useState<'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED'>('RECONNECTING');
  const wsConnected = wsState === 'CONNECTED';
  const [isFallbackSyncing, setIsFallbackSyncing] = useState(false);
  const [, setLastSeq] = useState(0);
  const lastSeqRef = useRef(0);
  const lbTimeframeRef = useRef<'MATCH' | 'WEEKLY' | 'SEASON'>(lbTimeframe);
  lbTimeframeRef.current = lbTimeframe;
  const refreshProfileRef = useRef(refreshProfile);
  refreshProfileRef.current = refreshProfile;
  const [overRefreshSignal, setOverRefreshSignal] = useState(0);
  const [settledBanner, setSettledBanner] = useState<string | null>(null);
  const [lastDeliveryEvent, setLastDeliveryEvent] = useState<LiveDeliveryFlash | null>(null);
  const [scoreChangeFlash, setScoreChangeFlash] = useState<ScoreChangeFlash | null>(null);
  const [teamFlash, setTeamFlash] = useState<{
    a: 'RUNS' | 'WICKET' | null;
    b: 'RUNS' | 'WICKET' | null;
  }>({ a: null, b: null });
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const teamFlashTimerRef = useRef<number | null>(null);
  const prevScoreRef = useRef<{
    matchId: string;
    aRuns: number;
    aWkts: number;
    aOv: string;
    bRuns: number;
    bWkts: number;
    bOv: string;
  } | null>(null);
  const [celebration, setCelebration] = useState<MatchCelebrationData | null>(null);
  const celebratedSessionRef = useRef<Set<string>>(new Set());
  const viewedMatchIdRef = useRef<string | undefined>(resolvedMatchId);
  viewedMatchIdRef.current = resolvedMatchId;
  const activeMatchRef = useRef<MatchRecord | undefined>(undefined);
  const prevStatusRef = useRef<{ matchId: string | undefined; status: MatchRecord['status'] | undefined }>({
    matchId: undefined,
    status: undefined,
  });

  // Reset ALL match-scoped state & cancel previous celebration immediately when switching matches
  useEffect(() => {
    setLiveMatch(undefined);
    setLastDeliveryEvent(null);
    setScoreChangeFlash(null);
    setTeamFlash({ a: null, b: null });
    setLastFetchedAt(null);
    if (teamFlashTimerRef.current) {
      window.clearTimeout(teamFlashTimerRef.current);
      teamFlashTimerRef.current = null;
    }
    prevScoreRef.current = null;
    setSettledBanner(null);
    setCelebration(null);
    activeMatchRef.current = undefined;
    prevStatusRef.current = { matchId: resolvedMatchId, status: undefined };
    lastSeqRef.current = 0;
    setLastSeq(0);
  }, [resolvedMatchId]);

  useEffect(() => {
    if (
      initialMatch &&
      (!resolvedMatchId ||
        initialMatch.id === resolvedMatchId ||
        initialMatch.slug === resolvedMatchId)
    ) {
      setLiveMatch(initialMatch);
      setLastFetchedAt(new Date().toISOString());
      // Seed baseline score snapshot so the very first live score change animates cleanly
      if (initialMatch.dataSource === 'SPORTSCORE_LIVE' && !prevScoreRef.current) {
        const innA = initialMatch.innings.find((i) => i.battingTeamId === initialMatch.teamA.id);
        const innB = initialMatch.innings.find((i) => i.battingTeamId === initialMatch.teamB.id);
        prevScoreRef.current = {
          matchId: initialMatch.id,
          aRuns: innA?.runs ?? 0,
          aWkts: innA?.wickets ?? 0,
          aOv: innA?.overs ?? '0',
          bRuns: innB?.runs ?? 0,
          bWkts: innB?.wickets ?? 0,
          bOv: innB?.overs ?? '0',
        };
      }
      const maxSeq = (initialMatch.commentary ?? []).reduce(
        (max, c) => Math.max(max, c.seq ?? 0),
        0
      );
      lastSeqRef.current = maxSeq;
      setLastSeq(maxSeq);
    }
  }, [initialMatch, resolvedMatchId]);

  const match =
    liveMatch &&
    (!resolvedMatchId ||
      liveMatch.id === resolvedMatchId ||
      liveMatch.slug === resolvedMatchId)
      ? liveMatch
      : initialMatch &&
          (!resolvedMatchId ||
            initialMatch.id === resolvedMatchId ||
            initialMatch.slug === resolvedMatchId)
        ? initialMatch
        : undefined;

  activeMatchRef.current = match;

  // One-time celebration strictly when THIS viewed match transitions live from LIVE -> COMPLETED
  useEffect(() => {
    if (!match) return;
    const prev = prevStatusRef.current;
    const wasLiveTransition =
      prev.matchId === match.id &&
      prev.status === 'LIVE' &&
      match.status === 'COMPLETED';

    if (wasLiveTransition) {
      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const nextCelebration = evaluateMatchCelebration({
        viewedMatchId: resolvedMatchId,
        match,
        wasLiveTransition: true,
        sessionSet: celebratedSessionRef.current,
        storage,
      });
      if (nextCelebration) {
        markCelebratedMatch(match.id, celebratedSessionRef.current, storage);
        setCelebration(nextCelebration);
      }
    }
    prevStatusRef.current = { matchId: match.id, status: match.status };
  }, [match, resolvedMatchId]);

  // WebSocket live subscription with sequence tracking & reconnect replay
  useEffect(() => {
    const activeId = match?.id ?? resolvedMatchId;
    if (!activeId) return;

    const socket = getRealtimeSocket();

    const joinRoom = () => {
      setWsState('CONNECTED');
      socket.emit('match:join', {
        matchId: activeId,
        lastSeq: lastSeqRef.current,
      });
    };

    const onDisconnect = () => setWsState('DISCONNECTED');
    const onReconnectAttempt = () => setWsState('RECONNECTING');

    const isCurrentActiveMatch = (incomingMatchId: string): boolean => {
      if (incomingMatchId !== activeId) return false;
      const currentViewed = viewedMatchIdRef.current;
      const currentObj = activeMatchRef.current;
      if (!currentViewed) return true;
      return (
        incomingMatchId === currentViewed ||
        (currentObj !== undefined &&
          currentObj.id === incomingMatchId &&
          currentObj.slug === currentViewed)
      );
    };

    const triggerTeamFlash = (a: 'RUNS' | 'WICKET' | null, b: 'RUNS' | 'WICKET' | null) => {
      if (!a && !b) return;
      setTeamFlash({ a, b });
      if (teamFlashTimerRef.current) window.clearTimeout(teamFlashTimerRef.current);
      teamFlashTimerRef.current = window.setTimeout(() => {
        setTeamFlash({ a: null, b: null });
      }, 1500);
    };

    const applyRealScoreSnapshot = (nextMatch: MatchRecord) => {
      setLastFetchedAt(new Date().toISOString());
      if (nextMatch.dataSource === 'SPORTSCORE_LIVE' && nextMatch.status === 'LIVE') {
        const innA = nextMatch.innings.find((i) => i.battingTeamId === nextMatch.teamA.id);
        const innB = nextMatch.innings.find((i) => i.battingTeamId === nextMatch.teamB.id);
        const nextSnap = {
          matchId: nextMatch.id,
          aRuns: innA?.runs ?? 0,
          aWkts: innA?.wickets ?? 0,
          aOv: innA?.overs ?? '0',
          bRuns: innB?.runs ?? 0,
          bWkts: innB?.wickets ?? 0,
          bOv: innB?.overs ?? '0',
        };
        const prev = prevScoreRef.current;
        if (prev && prev.matchId === nextSnap.matchId) {
          const dAWkts = nextSnap.aWkts - prev.aWkts;
          const dARuns = nextSnap.aRuns - prev.aRuns;
          const dBWkts = nextSnap.bWkts - prev.bWkts;
          const dBRuns = nextSnap.bRuns - prev.bRuns;
          const dWkts = Math.max(0, dAWkts) + Math.max(0, dBWkts);
          const dRuns = Math.max(0, dARuns) + Math.max(0, dBRuns);
          const ovChanged = nextSnap.aOv !== prev.aOv || nextSnap.bOv !== prev.bOv;
          const timeLabel = new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Kolkata',
          });

          triggerTeamFlash(
            dAWkts > 0 ? 'WICKET' : dARuns > 0 ? 'RUNS' : null,
            dBWkts > 0 ? 'WICKET' : dBRuns > 0 ? 'RUNS' : null
          );

          if (dWkts > 0) {
            setScoreChangeFlash({
              id: `sc-${Date.now()}`,
              kind: 'WICKET',
              label: dWkts === 1 ? 'WICKET!' : `+${dWkts} WICKETS`,
              sublabel: `Updated ${timeLabel}`,
            });
          } else if (dRuns > 0) {
            setScoreChangeFlash({
              id: `sc-${Date.now()}`,
              kind: 'RUNS',
              label: `+${dRuns} ${dRuns === 1 ? 'RUN' : 'RUNS'}`,
              sublabel: `Updated ${timeLabel}`,
            });
          } else if (ovChanged) {
            setScoreChangeFlash({
              id: `sc-${Date.now()}`,
              kind: 'OVER',
              label: 'SCORE UPDATE',
              sublabel: `Updated ${timeLabel}`,
            });
          }
        }
        prevScoreRef.current = nextSnap;
      }
      setLiveMatch(nextMatch);
    };

    const onSnapshot = (payload: { matchId: string; latestSeq: number; match: MatchRecord }) => {
      if (!isCurrentActiveMatch(payload.matchId) || payload.match.id !== activeId) return;
      applyRealScoreSnapshot(payload.match);
      if (payload.latestSeq >= lastSeqRef.current) {
        lastSeqRef.current = payload.latestSeq;
        setLastSeq(payload.latestSeq);
      }
    };

    const onReplay = (payload: {
      matchId: string;
      deliveries: NonNullable<MatchRecord['commentary']>;
    }) => {
      if (!isCurrentActiveMatch(payload.matchId) || payload.deliveries.length === 0) return;
      const highest = payload.deliveries.reduce(
        (max, d) => Math.max(max, d.seq ?? 0),
        lastSeqRef.current
      );
      lastSeqRef.current = highest;
      setLastSeq(highest);

      // Merge any missed deliveries into commentary feed (deduped by id, newest seq first)
      setLiveMatch((prev) => {
        if (!prev || prev.id !== activeId) return prev;
        const byId = new Map<string, NonNullable<MatchRecord['commentary']>[number]>();
        for (const item of prev.commentary ?? []) {
          byId.set(item.id, item);
        }
        for (const item of payload.deliveries) {
          byId.set(item.id, item);
        }
        const merged = Array.from(byId.values()).sort(
          (a, b) => (b.seq ?? 0) - (a.seq ?? 0)
        );
        return { ...prev, commentary: merged };
      });
      setOverRefreshSignal((n) => n + 1);
    };

    const onDeliveryNew = (payload: {
      matchId: string;
      seq: number;
      delivery?: {
        id?: string;
        over?: string;
        outcome?: NonNullable<MatchRecord['commentary']>[number]['outcome'];
        runs?: number;
        isWicket?: boolean;
        isBoundary?: boolean;
        headline?: string;
        description?: string;
      };
      match: MatchRecord;
    }) => {
      if (!isCurrentActiveMatch(payload.matchId) || payload.match.id !== activeId) return;
      // Once a match is officially completed, keep its final scoreboard permanently frozen
      if (activeMatchRef.current?.status === 'COMPLETED') return;
      if (payload.seq > lastSeqRef.current) {
        lastSeqRef.current = payload.seq;
        setLastSeq(payload.seq);
        setLiveMatch(payload.match);
        setOverRefreshSignal((n) => n + 1);

        const latestComm = payload.match.commentary?.[0];
        const outcome = payload.delivery?.outcome ?? latestComm?.outcome;
        if (outcome) {
          setLastDeliveryEvent({
            id: payload.delivery?.id ?? latestComm?.id ?? `seq-${payload.seq}`,
            seq: payload.seq,
            over: payload.delivery?.over ?? latestComm?.over ?? '',
            outcome,
            runs: payload.delivery?.runs ?? latestComm?.runs ?? 0,
            isWicket: Boolean(payload.delivery?.isWicket ?? latestComm?.isWicket),
            isBoundary: Boolean(payload.delivery?.isBoundary ?? latestComm?.isBoundary),
            headline:
              payload.delivery?.headline ??
              latestComm?.headline ??
              `Delivery ${payload.seq}`,
            description:
              payload.delivery?.description ?? latestComm?.description ?? '',
          });
        }
      }
    };

    const onMatchCompleted = (payload: MatchCompletedEventPayload) => {
      if (!isCurrentActiveMatch(payload.matchId)) return;
      const currentMatch = activeMatchRef.current;
      if (!currentMatch || currentMatch.id !== payload.matchId) return;

      const storage = typeof window !== 'undefined' ? window.localStorage : null;
      const nextCelebration = evaluateMatchCelebration({
        viewedMatchId: viewedMatchIdRef.current,
        match: { ...currentMatch, status: 'COMPLETED', statusNote: payload.resultText },
        event: payload,
        wasLiveTransition: false,
        sessionSet: celebratedSessionRef.current,
        storage,
      });

      if (nextCelebration) {
        markCelebratedMatch(payload.matchId, celebratedSessionRef.current, storage);
        setCelebration(nextCelebration);
      }
    };

    const onOverSettled = (payload: {
      matchId: string;
      overNumber: number;
      actualRuns: number;
      actualBucket: string;
      settledCount: number;
    }) => {
      if (!isCurrentActiveMatch(payload.matchId)) return;
      setSettledBanner(
        `Over ${payload.overNumber} settled: ${payload.actualRuns} runs (${payload.actualBucket}) · ${payload.settledCount} prediction(s) scored.`
      );
      setOverRefreshSignal((n) => n + 1);
      void refreshProfileRef.current();
    };

    const onLeaderboardUpdated = (payload: {
      matchId: string;
      entries: LeaderboardEntry[];
    }) => {
      if (!isCurrentActiveMatch(payload.matchId)) return;
      if (lbTimeframeRef.current === 'SEASON') {
        setLeaderboard(payload.entries);
      }
    };

    const onEngineReset = (payload: { matchId: string; match: MatchRecord }) => {
      if (!isCurrentActiveMatch(payload.matchId) || payload.match.id !== activeId) return;
      lastSeqRef.current = 0;
      setLastSeq(0);
      setLiveMatch(payload.match);
      setSettledBanner(null);
      setCelebration((prev) => (prev?.matchId === payload.matchId ? null : prev));
      setOverRefreshSignal((n) => n + 1);
    };

    if (socket.connected) joinRoom();
    else setWsState('DISCONNECTED');
    socket.on('connect', joinRoom);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('match:snapshot', onSnapshot);
    socket.on('match:replay', onReplay);
    socket.on('delivery:new', onDeliveryNew);
    socket.on('match:completed', onMatchCompleted);
    socket.on('over:settled', onOverSettled);
    socket.on('leaderboard:updated', onLeaderboardUpdated);
    socket.on('engine:reset', onEngineReset);

    return () => {
      socket.emit('match:leave', { matchId: activeId });
      socket.off('connect', joinRoom);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('match:snapshot', onSnapshot);
      socket.off('match:replay', onReplay);
      socket.off('delivery:new', onDeliveryNew);
      socket.off('match:completed', onMatchCompleted);
      socket.off('over:settled', onOverSettled);
      socket.off('leaderboard:updated', onLeaderboardUpdated);
      socket.off('engine:reset', onEngineReset);
    };
  }, [resolvedMatchId, match?.id]);

  // Safe HTTP fallback polling strictly when Socket.IO is disconnected on a LIVE SportScore match
  useEffect(() => {
    if (
      !match ||
      match.dataSource !== 'SPORTSCORE_LIVE' ||
      match.status !== 'LIVE' ||
      wsState === 'CONNECTED'
    ) {
      setIsFallbackSyncing(false);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState !== 'visible') return;
      setIsFallbackSyncing(true);
      try {
        const res = await matchService.fetchMatchById(match.id, { forceRefresh: true });
        if (!cancelled && res.match && res.match.id === match.id) {
          const innA = res.match.innings.find((i) => i.battingTeamId === res.match!.teamA.id);
          const innB = res.match.innings.find((i) => i.battingTeamId === res.match!.teamB.id);
          const prev = prevScoreRef.current;
          const nextSnap = {
            matchId: res.match.id,
            aRuns: innA?.runs ?? 0,
            aWkts: innA?.wickets ?? 0,
            aOv: innA?.overs ?? '0',
            bRuns: innB?.runs ?? 0,
            bWkts: innB?.wickets ?? 0,
            bOv: innB?.overs ?? '0',
          };
          if (prev && prev.matchId === nextSnap.matchId) {
            const dWkts = (nextSnap.aWkts - prev.aWkts) + (nextSnap.bWkts - prev.bWkts);
            const dRuns = (nextSnap.aRuns - prev.aRuns) + (nextSnap.bRuns - prev.bRuns);
            const ovChanged = nextSnap.aOv !== prev.aOv || nextSnap.bOv !== prev.bOv;
            const timeLabel = new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
              timeZone: 'Asia/Kolkata',
            });
            if (dWkts > 0) {
              setScoreChangeFlash({
                id: `fb-${Date.now()}`,
                kind: 'WICKET',
                label: dWkts === 1 ? 'WICKET!' : `+${dWkts} WICKETS`,
                sublabel: `Updated ${timeLabel}`,
              });
            } else if (dRuns > 0) {
              setScoreChangeFlash({
                id: `fb-${Date.now()}`,
                kind: 'RUNS',
                label: `+${dRuns} ${dRuns === 1 ? 'RUN' : 'RUNS'}`,
                sublabel: `Updated ${timeLabel}`,
              });
            } else if (ovChanged) {
              setScoreChangeFlash({
                id: `fb-${Date.now()}`,
                kind: 'OVER',
                label: 'SCORE UPDATE',
                sublabel: `Updated ${timeLabel}`,
              });
            }
          }
          prevScoreRef.current = nextSnap;
          setLastFetchedAt(new Date().toISOString());
          setLiveMatch(res.match);
        }
      } finally {
        if (!cancelled) setIsFallbackSyncing(false);
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 30_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void poll();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [match?.id, match?.dataSource, match?.status, wsState]);

  // Also refresh immediately when user returns to an active live match tab while WS is connected
  useEffect(() => {
    if (!match || match.dataSource !== 'SPORTSCORE_LIVE' || match.status !== 'LIVE') return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        const socket = getRealtimeSocket();
        if (socket.connected) {
          socket.emit('match:join', { matchId: match.id });
        }
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [match?.id, match?.dataSource, match?.status]);

  const [matchPolls, setMatchPolls] = useState<PredictionPoll[]>([]);
  const [savingPollId, setSavingPollId] = useState<string | null>(null);
  const [voteFeedback, setVoteFeedback] = useState<{
    type: 'success' | 'error' | 'auth';
    text: string;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    if (!match?.id) return;
    let cancelled = false;
    matchService.fetchMatchPredictions(match.id, token).then((res) => {
      if (!cancelled) setMatchPolls(res.polls);
    });
    return () => {
      cancelled = true;
    };
  }, [match?.id, token]);

  useEffect(() => {
    if (!match?.id) return;
    let cancelled = false;
    matchService.fetchMatchLeaderboard(match.id, lbTimeframe).then((res) => {
      if (!cancelled) setLeaderboard(res.entries);
    });
    return () => {
      cancelled = true;
    };
  }, [match?.id, lbTimeframe]);

  async function handleVote(pollId: string, optionId: string, targetMatchId: string) {
    setVoteFeedback(null);
    if (!isAuthenticated || !token) {
      setVoteFeedback({
        type: 'auth',
        text: 'Please log in to save your prediction.',
      });
      return;
    }
    setSavingPollId(pollId);
    try {
      const updated = await matchService.submitPrediction({
        matchId: targetMatchId,
        pollId,
        selectedOptionId: optionId,
        token,
      });
      setMatchPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setVoteFeedback({ type: 'success', text: 'Your prediction has been saved!' });
      void refreshProfile();
    } catch (err) {
      setVoteFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save prediction.',
      });
    } finally {
      setSavingPollId(null);
    }
  }

  const rawTab = searchParams.get('tab');
  const activeTab = rawTab ? normalizeTab(rawTab) : initialTab ?? 'overview';

  function setTab(tab: MatchTab) {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  }

  if (loading && !match) {
    return <HeroMatchSkeleton />;
  }

  if (notFound || !match) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12">
        <EmptyStatePanel
          title="Match not found"
          description={
            error ??
            `No match with ID "${resolvedMatchId}" exists in the current DEMO fixture list.`
          }
          actionLabel="Retry lookup"
          onAction={refetch}
        />
        <div className="mt-4 text-center">
          <Link to="/matches" className="text-[13px] font-semibold text-[#0f8a4f] hover:underline">
            Browse all matches
          </Link>
        </div>
      </div>
    );
  }

  const teamAInnings = match.innings.find((i) => i.battingTeamId === match.teamA.id);
  const teamBInnings = match.innings.find((i) => i.battingTeamId === match.teamB.id);

  return (
    <div>
      {error && (
        <div className="bg-[#f3f5f8] border-b border-[#e2e8f0]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2.5">
            <BackendNoticeBanner message={error} onRetry={refetch} compact />
          </div>
        </div>
      )}

      {/* SELECTIVE DARK BROADCAST SCOREBOARD MASTHEAD */}
      <section className="glass-dark text-[#f2f4f7] border-b">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-4 sm:pt-5">
          {/* Breadcrumb & meta */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#22334d]">
            <nav className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#9cb0c9]" aria-label="Breadcrumb">
              <Link
                to="/matches"
                className="inline-flex items-center gap-1 px-2 py-0.5 mr-1 rounded-[3px] bg-white/10 hover:bg-white/15 text-white font-medium ui-transition"
              >
                <ArrowLeft className="w-3 h-3" />
                Matches
              </Link>
              <Link to="/" className="hover:text-white ui-transition">
                Home
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-white truncate">
                {match.series} · {match.matchNumber}
              </span>
            </nav>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9cb0c9]">
              {match.dataSource === 'SPORTSCORE_LIVE' && (
                <a
                  href="https://sportscore.com/"
                  target="_blank"
                  rel="noopener"
                  className="font-mono text-[10.5px] font-medium px-2 py-0.5 rounded-[3px] bg-white/[0.06] border border-white/[0.14] text-[#c3d0e0] hover:text-white hover:border-[#2dd483]/60 ui-transition"
                >
                  Cricket data: SportScore
                </a>
              )}
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#7890af]" />
                {match.venue}, {match.city}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded-[2px] border ${
                  wsState === 'CONNECTED'
                    ? 'bg-[#0d2f22] border-[#1a6144] text-[#2dd483]'
                    : wsState === 'RECONNECTING'
                      ? 'bg-[#2a200b] border-[#5d4514] text-[#f4b942]'
                      : 'bg-[#2f1517] border-[#7f1d1d] text-[#fca5a5]'
                }`}
              >
                {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {isFallbackSyncing
                  ? 'Updating...'
                  : wsState === 'CONNECTED'
                    ? match.dataSource === 'SPORTSCORE_LIVE' && match.lastUpdated
                      ? `Live · ${new Date(match.lastUpdated).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                          timeZone: 'Asia/Kolkata',
                        })} IST`
                      : 'Connected'
                    : wsState === 'RECONNECTING'
                      ? 'Reconnecting...'
                      : 'Fallback Sync'}
              </span>
            </div>
          </div>

          {/* COMPACT HORIZONTAL SCOREBOARD: TEAM A FLAG | SCORE | CENTRAL EVENT | SCORE | TEAM B FLAG */}
          <div className="py-5 space-y-4">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              {/* Team A: Flag + Name + Score right beside it */}
              <div className="flex-1 flex items-center justify-between md:justify-start gap-3 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamBadge team={match.teamA} size="lg" onDark />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="font-sans tracking-normal text-[18px] sm:text-[20px] font-bold leading-tight text-white truncate">
                        {match.teamA.name}
                      </h1>
                      <FormatTag format={match.format} onDark />
                    </div>
                    {teamAInnings ? (
                      <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
                        <span
                          key={`a-${teamAInnings.runs}-${teamAInnings.wickets}-${teamAInnings.overs}`}
                          className={`text-[24px] sm:text-[28px] font-bold leading-none text-white num-tabular ${
                            teamFlash.a === 'WICKET'
                              ? 'cricket-wicket-flash'
                              : teamFlash.a === 'RUNS' || (lastDeliveryEvent && wsConnected && match.status === 'LIVE')
                                ? 'cricket-score-pop'
                                : ''
                          }`}
                        >
                          {teamAInnings.runs === 0 && teamAInnings.overs === '0.0'
                            ? '—'
                            : `${teamAInnings.runs}/${teamAInnings.wickets}`}
                        </span>
                        <span className="font-mono text-[12px] text-[#b4c4d8] num-tabular">
                          {teamAInnings.runs === 0 && teamAInnings.overs === '0.0'
                            ? 'Yet to bat'
                            : `(${teamAInnings.overs} ov · RR ${teamAInnings.runRate.toFixed(2)})`}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-0.5 font-mono text-[12px] text-[#f4b942]">
                        {match.startTimeLocal}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Central Delivery-Event Area (horizontally between both teams, no VS text) */}
              <div className="flex justify-center shrink-0">
                <CentralDeliveryEvent
                  event={match.status === 'COMPLETED' ? null : lastDeliveryEvent}
                  scoreChange={match.status === 'COMPLETED' ? null : scoreChangeFlash}
                  status={match.status}
                  statusNote={match.statusNote}
                  connected={wsConnected}
                />
              </div>

              {/* Team B: Score right beside Flag + Name */}
              <div className="flex-1 flex items-center justify-between md:justify-end gap-3 min-w-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#1e2f47]">
                <div className="flex items-center gap-3 md:flex-row-reverse md:text-right min-w-0">
                  <TeamBadge team={match.teamB} size="lg" onDark />
                  <div className="min-w-0">
                    <div className="text-[18px] sm:text-[20px] font-semibold leading-tight text-[#d0dceb] truncate">
                      {match.teamB.name}
                    </div>
                    {teamBInnings ? (
                      <div className="mt-0.5 flex items-baseline gap-2 md:justify-end flex-wrap">
                        <span
                          key={`b-${teamBInnings.runs}-${teamBInnings.wickets}-${teamBInnings.overs}`}
                          className={`text-[22px] sm:text-[26px] font-bold leading-none text-[#d0dceb] num-tabular ${
                            teamFlash.b === 'WICKET'
                              ? 'cricket-wicket-flash'
                              : teamFlash.b === 'RUNS'
                                ? 'cricket-score-pop'
                                : ''
                          }`}
                        >
                          {teamBInnings.runs === 0 && teamBInnings.overs === '0.0'
                            ? '—'
                            : `${teamBInnings.runs}/${teamBInnings.wickets}`}
                        </span>
                        <span className="font-mono text-[12px] text-[#9cb0c9] num-tabular">
                          {teamBInnings.runs === 0 && teamBInnings.overs === '0.0'
                            ? 'Yet to bat'
                            : `(${teamBInnings.overs} ov · RR ${teamBInnings.runRate.toFixed(2)})`}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-0.5 font-mono text-[12px] text-[#9cb0c9]">
                        {match.dateLabel}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Match status line + rates */}
            <div className="pt-3.5 border-t border-[#22334d] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <StatusBadge status={match.status} minimal onDark />
                {match.status === 'COMPLETED' ? (
                  <button
                    type="button"
                    onClick={() => setTab('scorecard')}
                    className="group inline-flex flex-wrap items-center gap-2 text-left text-[14px] sm:text-[15px] font-semibold text-white hover:text-[#2dd483] ui-transition"
                    title="View full scorecard"
                  >
                    <span>{match.statusNote}</span>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] px-2 py-0.5 rounded-[3px] bg-white/10 group-hover:bg-[#0f8a4f] text-[#d0dceb] group-hover:text-white ui-transition">
                      View Scorecard →
                    </span>
                  </button>
                ) : (
                  <p
                    className={`text-[14px] sm:text-[15px] font-semibold ${
                      match.status === 'LIVE' ? 'text-[#2dd483]' : 'text-[#f4b942]'
                    }`}
                  >
                    {match.statusNote}
                  </p>
                )}
              </div>

              {(match.currentRunRate !== undefined || match.requiredRunRate !== undefined || match.target !== undefined) && (
                <div className="flex flex-wrap items-center gap-5 font-mono num-tabular text-[12.5px]">
                  {match.target !== undefined && (
                    <div>
                      <span className="text-[#8399b4] mr-1.5">TGT</span>
                      <span className="font-semibold text-white">{match.target}</span>
                    </div>
                  )}
                  {match.currentRunRate !== undefined && (
                    <div>
                      <span className="text-[#8399b4] mr-1.5">CRR</span>
                      <span className="font-semibold text-white">
                        {match.currentRunRate.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {match.requiredRunRate !== undefined && (
                    <div>
                      <span className="text-[#8399b4] mr-1.5">RRR</span>
                      <span className="font-semibold text-[#f4b942]">
                        {match.requiredRunRate.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* IMMEDIATELY VISIBLE BATTERS, SIX-BALL OVER DISPLAY & CURRENT BOWLER */}
            {match.currentCrease && (() => {
              const activeInn = match.innings[match.activeInningsIndex ?? 0];
              const battingTeam =
                activeInn?.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
              const bowlingTeam =
                battingTeam.id === match.teamA.id ? match.teamB : match.teamA;
              const currentBowler =
                match.currentCrease.bowlers.find((bw) => bw.isCurrent) ??
                match.currentCrease.bowlers[0];

              // Highest/latest over when genuine delivery data exists (never fabricate real balls)
              const sortedOvers = [...match.currentCrease.recentOvers].sort(
                (a, b) => b.overNumber - a.overNumber
              );
              const latestOver = sortedOvers[0] ?? null;
              const legalBalls = latestOver
                ? latestOver.balls.filter((ball) => ball !== 'Wd' && ball !== 'Nb')
                : [];
              const extraBalls = latestOver
                ? latestOver.balls.filter((ball) => ball === 'Wd' || ball === 'Nb')
                : [];
              const sixSlots: (string | null)[] = Array.from(
                { length: 6 },
                (_, idx) => legalBalls[idx] ?? null
              );

              const slotStyle = (val: string | null) => {
                if (val === null)
                  return 'bg-white/[0.03] border-dashed border-white/[0.16] text-[#64748b]';
                if (val === 'W')
                  return 'bg-[#3b2508] border-[#d99018] text-[#fcd34d] font-bold';
                if (val === '6')
                  return 'bg-[#0f8a4f] border-[#2dd483] text-white font-bold';
                if (val === '4')
                  return 'bg-[#0d3b27] border-[#2dd483] text-[#6ee7a8] font-bold';
                if (val === '0')
                  return 'bg-white/[0.05] border-white/[0.14] text-[#9cb0c9]';
                return 'bg-white/[0.08] border-white/[0.2] text-white font-semibold';
              };

              return (
                <div className="pt-3.5 border-t border-[#22334d] grid grid-cols-1 lg:grid-cols-12 gap-4 text-[13px]">
                  {/* Batting pair — crisp aligned tabular columns */}
                  <div className="lg:col-span-6 bg-white/[0.04] border border-white/[0.08] rounded-[5px] px-3.5 py-2.5 overflow-x-auto no-scrollbar">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9cb0c9] mb-1.5">
                      Batting · {battingTeam.name}
                    </div>
                    <table className="w-full table-fixed border-collapse min-w-[320px]">
                      <colgroup>
                        <col className="w-[46%]" />
                        <col className="w-[11%]" />
                        <col className="w-[11%]" />
                        <col className="w-[9%]" />
                        <col className="w-[9%]" />
                        <col className="w-[14%]" />
                      </colgroup>
                      <thead>
                        <tr className="text-[10px] font-mono uppercase tracking-[0.05em] text-[#7f97b5] border-b border-white/[0.07]">
                          <th className="pb-1 text-left font-medium">Batter</th>
                          <th className="pb-1 text-right font-medium">R</th>
                          <th className="pb-1 text-right font-medium">B</th>
                          <th className="pb-1 text-right font-medium">4s</th>
                          <th className="pb-1 text-right font-medium">6s</th>
                          <th className="pb-1 text-right font-medium">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {match.currentCrease.batters.slice(0, 2).map((b) => (
                          <tr key={b.id}>
                            <td className="py-1.5 pr-2 font-semibold text-white truncate">
                              <PlayerLink name={b.name} className="text-white hover:text-[#2dd483]" />
                              {!b.isOut ? (
                                <span
                                  className="text-[#2dd483] ml-0.5 font-mono font-bold"
                                  title={b.isStriker ? 'On strike (not out)' : 'Not out'}
                                >
                                  *
                                </span>
                              ) : null}
                            </td>
                            <td className="py-1.5 text-right font-mono num-tabular font-bold text-white">
                              {b.runs}
                            </td>
                            <td className="py-1.5 text-right font-mono num-tabular text-[#cbd5e1]">
                              {b.balls}
                            </td>
                            <td className="py-1.5 text-right font-mono num-tabular text-[#9cb0c9]">
                              {b.fours}
                            </td>
                            <td className="py-1.5 text-right font-mono num-tabular text-[#9cb0c9]">
                              {b.sixes}
                            </td>
                            <td className="py-1.5 text-right font-mono num-tabular text-[#cbd5e1]">
                              {b.strikeRate.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Six-Ball Over Display (Demo / delivery-backed only — omitted on SportScore real matches) & Current Bowler */}
                  <div className="lg:col-span-6 bg-white/[0.04] border border-white/[0.08] rounded-[5px] px-3.5 py-2.5 flex flex-col justify-between space-y-2.5">
                    {match.dataSource !== 'SPORTSCORE_LIVE' && latestOver && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono">
                          <span className="uppercase tracking-[0.06em] font-semibold text-[#9cb0c9]">
                            Over {latestOver.overNumber}
                          </span>
                          <span className="text-[#d0dceb] font-semibold num-tabular">
                            {latestOver.runsConceded} run{latestOver.runsConceded === 1 ? '' : 's'}
                            {extraBalls.length > 0 ? ` · ${extraBalls.length} extra${extraBalls.length > 1 ? 's' : ''}` : ''}
                          </span>
                        </div>

                        <div
                          className="grid grid-cols-6 gap-1.5"
                          role="group"
                          aria-label={`Over ${latestOver.overNumber} legal deliveries`}
                        >
                          {sixSlots.map((ball, idx) => (
                            <div
                              key={`slot-${latestOver.overNumber}-${idx}`}
                              className={`h-7 rounded-[4px] border flex items-center justify-center font-mono text-[12px] num-tabular transition-colors ${slotStyle(ball)}`}
                              title={
                                ball === null
                                  ? `Legal ball ${idx + 1} pending`
                                  : `Ball ${idx + 1}: ${ball === '0' ? 'Dot ball' : ball}`
                              }
                            >
                              {ball === null ? '—' : ball === '0' ? '•' : ball}
                            </div>
                          ))}
                        </div>

                        {extraBalls.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <span className="text-[10px] font-mono text-[#7f97b5] mr-0.5">Extras:</span>
                            {extraBalls.map((ex, i) => (
                              <span
                                key={`ex-${latestOver.overNumber}-${i}`}
                                className="px-1.5 py-[1px] rounded-[3px] bg-[#2a2110] border border-[#8a6d20] text-[#fde68a] font-mono text-[10px] font-semibold"
                              >
                                {ex}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Current Bowler — aligned tabular columns */}
                    <div
                      className={`${
                        match.dataSource !== 'SPORTSCORE_LIVE' && latestOver
                          ? 'pt-2 border-t border-white/[0.07]'
                          : ''
                      } overflow-x-auto no-scrollbar`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9cb0c9] mb-1">
                        Bowling · {bowlingTeam.name}
                      </div>
                      {currentBowler ? (
                        <table className="w-full table-fixed border-collapse min-w-[300px]">
                          <colgroup>
                            <col className="w-[46%]" />
                            <col className="w-[11%]" />
                            <col className="w-[9%]" />
                            <col className="w-[11%]" />
                            <col className="w-[9%]" />
                            <col className="w-[14%]" />
                          </colgroup>
                          <thead>
                            <tr className="text-[10px] font-mono uppercase tracking-[0.05em] text-[#7f97b5] border-b border-white/[0.07]">
                              <th className="pb-1 text-left font-medium">Bowler</th>
                              <th className="pb-1 text-right font-medium">O</th>
                              <th className="pb-1 text-right font-medium">M</th>
                              <th className="pb-1 text-right font-medium">R</th>
                              <th className="pb-1 text-right font-medium">W</th>
                              <th className="pb-1 text-right font-medium">Econ</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="pt-1.5 pr-2 font-semibold text-white truncate">
                                <PlayerLink name={currentBowler.name} className="text-white hover:text-[#2dd483]" />
                              </td>
                              <td className="pt-1.5 text-right font-mono num-tabular text-[#d0dceb]">
                                {currentBowler.overs}
                              </td>
                              <td className="pt-1.5 text-right font-mono num-tabular text-[#9cb0c9]">
                                {currentBowler.maidens}
                              </td>
                              <td className="pt-1.5 text-right font-mono num-tabular text-[#d0dceb]">
                                {currentBowler.runs}
                              </td>
                              <td className="pt-1.5 text-right font-mono num-tabular font-bold text-[#f4b942]">
                                {currentBowler.wickets}
                              </td>
                              <td className="pt-1.5 text-right font-mono num-tabular font-semibold text-white">
                                {currentBowler.economy.toFixed(2)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      ) : (
                        <span className="text-[12px] text-[#9cb0c9]">Not available</span>
                      )}
                      {match.stats?.partnership && (
                        <div className="text-[10.5px] font-mono text-[#9cb0c9] pt-1.5 mt-1 border-t border-white/[0.05]">
                          Partnership: {match.stats.partnership.runs} runs ({match.stats.partnership.balls} balls)
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </section>

      {/* STICKY TRANSLUCENT SECTION TAB BAR */}
      <div className="glass-subnav border-b border-[#e2e8f0]/90 sticky top-16 z-30">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 relative">
          <div className="overflow-x-auto no-scrollbar pr-8">
            <div className="flex items-center gap-1 min-w-max" role="tablist" aria-label="Match Centre sections">
              {TAB_ITEMS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-3.5 text-[13px] font-semibold border-b-[3px] -mb-[1px] ui-transition whitespace-nowrap ${
                      active
                        ? 'border-[#0f8a4f] text-[#0f1722]'
                        : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#0f8a4f]' : 'text-[#94a3b8]'}`} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div
            className="pointer-events-none md:hidden absolute inset-y-0 right-4 w-10 bg-gradient-to-l from-white to-transparent"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* SECTION-FOCUSED TAB CONTENT */}
      <div
        key={`${match.id}-${activeTab}`}
        className="max-w-[1320px] mx-auto px-4 sm:px-6 py-7 sm:py-8 kbz-tab-enter"
        role="tabpanel"
        aria-label={TAB_ITEMS.find((t) => t.id === activeTab)?.label}
      >
        {activeTab === 'overview' && (
          match.status === 'UPCOMING' ? (
            <UpcomingMatchPreview match={match} />
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Win Probability + Recent Overs + Momentum Tracker + Highlights */}
            <div className="lg:col-span-8 space-y-6">
              <WinProbabilityBar match={match} variant="card" />
              {match.currentCrease ? (
                <div className="glass-light rounded-[6px] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[#0f1722]">
                      Over-by-Over &amp; Recent Overs
                    </span>
                    <div className="flex items-center gap-3">
                      {match.innings[match.activeInningsIndex ?? 0] && (
                        <span className="font-mono text-[11px] font-semibold text-[#0c7542] bg-[#e8f6ef] border border-[#b6e3cb] px-2 py-0.5 rounded-[2px]">
                          {match.innings[match.activeInningsIndex ?? 0].label}{' '}
                          {match.innings[match.activeInningsIndex ?? 0].runs}/
                          {match.innings[match.activeInningsIndex ?? 0].wickets} (
                          {match.innings[match.activeInningsIndex ?? 0].overs} ov)
                        </span>
                      )}
                      {match.stats?.partnership && (
                        <span className="text-[12px] font-mono font-medium text-[#475569]">
                          P’ship {match.stats.partnership.runs} ({match.stats.partnership.balls}b)
                        </span>
                      )}
                    </div>
                  </div>

                  {match.currentCrease.recentOvers.length > 0 ? (() => {
                    const overs = [...match.currentCrease.recentOvers].sort(
                      (a, b) => b.overNumber - a.overNumber
                    );
                    const currentOver = overs[0];
                    const currentOverWkts = currentOver.balls.filter((b) => b === 'W').length;
                    return (
                      <div className="divide-y divide-[#eef2f6] bg-white">
                        {/* Highlighted Current Over strip */}
                        <div className="px-4 sm:px-5 py-3.5 bg-[#f8fafc]/80 flex flex-wrap items-center justify-between gap-3 kbz-over-complete">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] bg-[#0f1a2b] text-[#2dd483]">
                                Over {currentOver.overNumber}
                              </span>
                              <span className="font-mono num-tabular text-[12px] font-bold text-[#0f1722]">
                                {currentOver.runsConceded} run{currentOver.runsConceded === 1 ? '' : 's'}
                              </span>
                              {currentOverWkts > 0 && (
                                <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#fef6e7] border border-[#f2d49b] text-[#9b6206]">
                                  {currentOverWkts} WKT{currentOverWkts > 1 ? 'S' : ''}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {currentOver.balls.map((ball, i) => (
                              <BallChip key={`cur-${currentOver.overNumber}-${i}`} outcome={ball} size="sm" />
                            ))}
                          </div>
                        </div>

                        {/* Recent Overs Summary Strip */}
                        <div className="px-4 sm:px-5 py-3.5 relative">
                          <div className="flex items-stretch gap-5 overflow-x-auto no-scrollbar pb-1 pr-8 divide-x divide-[#e2e8f0]">
                            {overs.map((ov, idx) => {
                              const wkts = ov.balls.filter((b) => b === 'W').length;
                              return (
                                <div
                                  key={ov.overNumber}
                                  className={`shrink-0 space-y-1.5 ${idx > 0 ? 'pl-5' : ''}`}
                                >
                                  <div className="flex items-center justify-between gap-4 text-[11px] font-mono">
                                    <span className="text-[#0f1722] font-bold">Ov {ov.overNumber}</span>
                                    <span className="text-[#64748b]">
                                      {ov.runsConceded}r{wkts > 0 ? ` · ${wkts}w` : ''}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {ov.balls.map((ball, i) => (
                                      <BallChip key={`${ov.overNumber}-${i}`} outcome={ball} size="sm" />
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div
                            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="px-4 sm:px-5 py-5 bg-white text-[12.5px] text-[#64748b] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0f1722]">
                          Over-by-over ball data is unavailable for this fixture
                        </p>
                        <p className="mt-0.5 text-[12px]">
                          Live score, overs, and player figures update automatically, while individual delivery events are not supplied by the data provider.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-6 shadow-[0_1px_2px_rgba(15,23,34,0.04)]">
                  <div className="flex items-center gap-2 text-[#b87508] mb-1.5">
                    <Shield className="w-4 h-4" />
                    <h2 className="text-[14px] font-bold text-[#0f1722]">Match Info</h2>
                  </div>
                  <p className="text-[13px] text-[#475569]">
                    {match.statusNote}. Live batting & bowling tables appear once play is underway.
                  </p>
                </div>
              )}

              <MomentumTracker match={match} />

              <MatchHighlights match={match} onJumpToTab={(t) => setTab(t)} />
            </div>

            {/* Right 4 cols: Match Information + Playing XI + Match Pulse Timeline */}
            <aside className="lg:col-span-4 space-y-6">
              {/* Match Information — honest "Not available yet" when missing */}
              <div className="glass-light rounded-[6px] overflow-hidden">
                <div className="px-4 py-3 bg-[#f8fafc] border-b border-[#e2e8f0]">
                  <h3 className="text-[13px] font-bold text-[#0f1722]">Match Information</h3>
                </div>
                <dl className="divide-y divide-[#eef2f6] text-[12px]">
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">Tournament</dt>
                    <dd className="text-right font-medium text-[#0f1722]">{match.series}</dd>
                  </div>
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">Venue</dt>
                    <dd className="text-right font-medium text-[#0f1722]">
                      {match.venue}, {match.city}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">Date & Time</dt>
                    <dd className="text-right font-mono text-[#334155]">
                      {match.dateLabel} · {match.startTimeLocal}
                    </dd>
                  </div>
                  {match.status === 'LIVE' && (() => {
                    const activeIdx = match.activeInningsIndex ?? 0;
                    const activeInn = match.innings[activeIdx];
                    const battingTeam =
                      activeInn?.battingTeamId === match.teamA.id
                        ? match.teamA
                        : activeInn?.battingTeamId === match.teamB.id
                          ? match.teamB
                          : undefined;
                    const bowlingTeam =
                      battingTeam?.id === match.teamA.id
                        ? match.teamB
                        : battingTeam?.id === match.teamB.id
                          ? match.teamA
                          : undefined;
                    if (!activeInn || !battingTeam || !bowlingTeam) return null;
                    return (
                      <>
                        <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                          <dt className="text-[#64748b] shrink-0">Current Innings</dt>
                          <dd className="text-right font-medium text-[#0f1722]">{activeInn.label}</dd>
                        </div>
                        <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                          <dt className="text-[#64748b] shrink-0">Batting / Bowling</dt>
                          <dd className="text-right font-medium text-[#0f1722]">
                            {battingTeam.name} / {bowlingTeam.name}
                          </dd>
                        </div>
                      </>
                    );
                  })()}
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">Toss</dt>
                    <dd className="text-right font-medium text-[#0f1722]">
                      {match.toss ?? <span className="text-[#94a3b8] italic">Not available yet</span>}
                    </dd>
                  </div>
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">
                      {match.status === 'COMPLETED' ? 'Result' : 'Status'}
                    </dt>
                    <dd className="text-right font-semibold text-[#0c7542]">{match.statusNote}</dd>
                  </div>
                  <div className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <dt className="text-[#64748b] shrink-0">Player of Match</dt>
                    <dd className="text-right font-medium text-[#0f1722]">
                      {match.playerOfTheMatch ?? (
                        <span className="text-[#94a3b8] italic">Not available yet</span>
                      )}
                    </dd>
                  </div>
                  {match.dataSource === 'SPORTSCORE_LIVE' && match.lastUpdated && (
                    <div className="px-4 py-2 flex items-start justify-between gap-3 bg-[#f8fafc] text-[11px] text-[#64748b]">
                      <dt className="shrink-0">Provider Updated</dt>
                      <dd className="text-right font-mono text-[#334155]">
                        {new Date(match.lastUpdated).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: true,
                          timeZone: 'Asia/Kolkata',
                        })}{' '}
                        IST
                      </dd>
                    </div>
                  )}
                  {match.dataSource === 'SPORTSCORE_LIVE' && lastFetchedAt && (
                    <div className="px-4 py-2 flex items-start justify-between gap-3 bg-[#f8fafc] text-[11px] text-[#64748b]">
                      <dt className="shrink-0">Last Checked</dt>
                      <dd className="text-right font-mono text-[#64748b]">
                        {new Date(lastFetchedAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: true,
                          timeZone: 'Asia/Kolkata',
                        })}{' '}
                        IST
                      </dd>
                    </div>
                  )}
                  <div className="px-4 py-2 flex items-start justify-between gap-3 bg-[#f8fafc] text-[11px] text-[#64748b]">
                    <dt className="shrink-0">Data Source</dt>
                    <dd className="text-right">
                      {match.dataSource === 'SPORTSCORE_LIVE' ? (
                        <a
                          href="https://sportscore.com/"
                          target="_blank"
                          rel="noopener"
                          className="font-semibold text-[#0f8a4f] hover:underline"
                        >
                          Cricket data: SportScore
                        </a>
                      ) : source === 'API' ? (
                        'Simulated match feed (DEMO)'
                      ) : (
                        'Offline demo fallback'
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Playing XI / Recorded Squads — strictly from match scorecards */}
              <div className="glass-light rounded-[6px] overflow-hidden">
                <div className="px-4 py-3 bg-[#f8fafc] border-b border-[#e2e8f0]">
                  <h3 className="text-[13px] font-bold text-[#0f1722]">Playing XI & Squads</h3>
                </div>
                <div className="p-4 space-y-4 text-[12px]">
                  {(() => {
                    const cards = match.scorecards ?? [];
                    const teamACard = cards.find((c) => c.battingTeamId === match.teamA.id);
                    const teamBCard = cards.find((c) => c.battingTeamId === match.teamB.id);
                    const teamAPlayers = teamACard
                      ? [...teamACard.batters.map((b) => b.name), ...teamACard.didNotBat]
                      : teamBCard
                        ? teamBCard.bowlers.map((bw) => bw.name)
                        : [];
                    const teamBPlayers = teamBCard
                      ? [...teamBCard.batters.map((b) => b.name), ...teamBCard.didNotBat]
                      : teamACard
                        ? teamACard.bowlers.map((bw) => bw.name)
                        : [];

                    return [
                      { team: match.teamA, players: Array.from(new Set(teamAPlayers)) },
                      { team: match.teamB, players: Array.from(new Set(teamBPlayers)) },
                    ].map(({ team, players }) => (
                      <div key={team.id} className="space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-[#0f1722]">
                          <TeamBadge team={team} size="sm" />
                          <span>{team.name}</span>
                        </div>
                        {players.length > 0 ? (
                          <p className="text-[#475569] leading-relaxed">
                            {players.join(', ')}
                          </p>
                        ) : (
                          <p className="text-[#94a3b8] italic">Not available yet</p>
                        )}
                      </div>
                    ));
                  })()}
                </div>
              </div>

              <MatchPulse match={match} onJumpToTab={(t) => setTab(t)} />
            </aside>
          </div>
          )
        )}

        {activeTab === 'scorecard' && (
          <div className="space-y-6">
            <ScorecardView match={match} />
            <WinProbabilityBar match={match} variant="card" />
          </div>
        )}

        {activeTab === 'commentary' && <CommentaryView match={match} />}

        {activeTab === 'stats' && <MatchStatsView match={match} />}

        {activeTab === 'predictions' && (
          <div className="space-y-6">
            <FanStreakBanner />

            <AiMatchAnalysisCard match={match} />

            <NextOverPredictor
              matchId={match.id}
              refreshSignal={overRefreshSignal}
              settledBanner={settledBanner}
            />

            <div className="border-b border-[#d6dde6] pb-4 pt-2">
              <h2 className="text-[20px] font-bold text-[#0f1722]">Match Polls</h2>
              <p className="mt-1 text-[13px] text-[#64748b]">
                Additional polls for this fixture.
              </p>
            </div>

            {voteFeedback && (
              <div
                className={`px-4 py-3 rounded-[4px] border flex flex-wrap items-center justify-between gap-2 text-[13px] ${
                  voteFeedback.type === 'success'
                    ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542]'
                    : voteFeedback.type === 'auth'
                      ? 'bg-[#fef6e7] border-[#f2d49b] text-[#8a5504]'
                      : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {voteFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <AlertCircle className="w-4 h-4" />
                  )}
                  {voteFeedback.text}
                </span>
                {voteFeedback.type === 'auth' && (
                  <Link
                    to="/login"
                    className="px-3 py-1 rounded-[3px] bg-[#0f1a2b] text-white text-[12px] font-semibold"
                  >
                    Login
                  </Link>
                )}
              </div>
            )}

            {matchPolls.length === 0 ? (
              <EmptyStatePanel
                title="No polls for this match"
                description="Visit the Predictions page to vote on other active fixtures."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {matchPolls.map((poll) => (
                  <PredictionCard
                    key={poll.id}
                    poll={poll}
                    saving={savingPollId === poll.id}
                    onVote={handleVote}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'leaderboard' && (
          <div className="space-y-5">
            <FanStreakBanner />

            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d6dde6]">
              <div className="pb-4">
                <h2 className="text-[22px] font-bold text-[#0f1722]">
                  Fan Leaderboard
                </h2>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  Community standings ranked by points, accuracy, and active streaks.
                </p>
              </div>
              <div className="flex items-center gap-5 -mb-[1px] text-[13px]">
                {(['MATCH', 'WEEKLY', 'SEASON'] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setLbTimeframe(tf)}
                    className={`pb-3 font-semibold border-b-[3px] ui-transition ${
                      lbTimeframe === tf
                        ? 'border-[#0f8a4f] text-[#0f1722]'
                        : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
                    }`}
                  >
                    {tf === 'MATCH' ? 'This Match' : tf === 'WEEKLY' ? 'Weekly' : 'Season'}
                  </button>
                ))}
              </div>
            </div>
            {lbTimeframe === 'MATCH' && leaderboard.length === 0 ? (
              <EmptyStatePanel
                title="No match-specific predictions scored yet"
                description="Predictions submitted and settled for this match will appear here with genuine points and accuracy."
              />
            ) : (
              <LeaderboardTable entries={leaderboard} />
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="max-w-3xl space-y-5">
            <FanZoneCard matchId={match.id} teamA={match.teamA} teamB={match.teamB} />
            <FanChatPanel matchId={match.id} />
          </div>
        )}
      </div>

      {celebration &&
        match.status === 'COMPLETED' &&
        celebration.matchId === match.id &&
        (!resolvedMatchId ||
          resolvedMatchId === match.id ||
          resolvedMatchId === match.slug) && (
          <MatchWinCelebration
            key={celebration.matchId}
            matchId={celebration.matchId}
            winnerName={celebration.winnerTeamName}
            winnerTeam={
              celebration.winnerTeamName.toLowerCase() === match.teamA.name.toLowerCase()
                ? match.teamA
                : celebration.winnerTeamName.toLowerCase() === match.teamB.name.toLowerCase()
                  ? match.teamB
                  : null
            }
            loserName={celebration.loserTeamName}
            finalScoreSummary={
              match.innings.length > 0
                ? match.innings
                    .map((inn) => {
                      const t = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
                      return `${t.shortName} ${inn.runs}/${inn.wickets} (${inn.overs})`;
                    })
                    .join(' · ')
                : null
            }
            resultText={celebration.resultText}
            playerOfTheMatch={celebration.playerOfTheMatch}
            accentHex={celebration.accentHex}
            onViewScorecard={() => {
              const storage =
                typeof window !== 'undefined' ? window.localStorage : null;
              markCelebratedMatch(
                celebration.matchId,
                celebratedSessionRef.current,
                storage
              );
              setCelebration(null);
              setTab('scorecard');
            }}
            onClose={() => {
              const storage =
                typeof window !== 'undefined' ? window.localStorage : null;
              markCelebratedMatch(
                celebration.matchId,
                celebratedSessionRef.current,
                storage
              );
              setCelebration(null);
            }}
          />
        )}
    </div>
  );
}
