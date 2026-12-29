import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, Globe, Info, Search, X } from 'lucide-react';
import {
  BackendNoticeBanner,
  EmptyStatePanel,
  MatchCardSkeleton,
} from '../components/common/StateFeedback';
import { MatchCard } from '../components/match/MatchCard';
import { useMatches } from '../hooks/useMatches';
import { getRealtimeSocket } from '../realtime/socketClient';
import { apiRequest, type ApiEnvelope } from '../services/apiClient';
import type { MatchRecord, MatchStatus } from '../types/cricket';

interface MatchesPageProps {
  initialStatus?: 'ALL' | MatchStatus;
  title: string;
  subtitle: string;
}

const INTERNATIONAL_TEAMS: { code: string; name: string; aliases: string[] }[] = [
  { code: 'IND', name: 'India', aliases: ['ind', 'india', 'team india'] },
  { code: 'AUS', name: 'Australia', aliases: ['aus', 'australia'] },
  { code: 'ENG', name: 'England', aliases: ['eng', 'england'] },
  { code: 'RSA', name: 'South Africa', aliases: ['rsa', 'sa', 'south africa', 'proteas'] },
  { code: 'NZ', name: 'New Zealand', aliases: ['nz', 'new zealand', 'kiwis'] },
  { code: 'PAK', name: 'Pakistan', aliases: ['pak', 'pakistan'] },
  { code: 'SL', name: 'Sri Lanka', aliases: ['sl', 'sri lanka'] },
  { code: 'BAN', name: 'Bangladesh', aliases: ['ban', 'bangladesh'] },
  { code: 'WI', name: 'West Indies', aliases: ['wi', 'west indies', 'windies'] },
  { code: 'AFG', name: 'Afghanistan', aliases: ['afg', 'afghanistan'] },
  { code: 'ZIM', name: 'Zimbabwe', aliases: ['zim', 'zimbabwe'] },
  { code: 'IRE', name: 'Ireland', aliases: ['ire', 'ireland'] },
  { code: 'SCO', name: 'Scotland', aliases: ['sco', 'scotland'] },
  { code: 'NED', name: 'Netherlands', aliases: ['ned', 'netherlands'] },
];

const IPL_TEAMS: { code: string; name: string; aliases: string[] }[] = [
  { code: 'MI', name: 'Mumbai Indians', aliases: ['mi', 'mumbai', 'mumbai indians'] },
  { code: 'CSK', name: 'Chennai Super Kings', aliases: ['csk', 'chennai', 'chennai super kings'] },
  { code: 'RCB', name: 'Royal Challengers Bengaluru', aliases: ['rcb', 'bangalore', 'bengaluru', 'royal challengers'] },
  { code: 'KKR', name: 'Kolkata Knight Riders', aliases: ['kkr', 'kolkata', 'knight riders'] },
  { code: 'DC', name: 'Delhi Capitals', aliases: ['dc', 'delhi', 'delhi capitals'] },
  { code: 'SRH', name: 'Sunrisers Hyderabad', aliases: ['srh', 'hyderabad', 'sunrisers'] },
  { code: 'RR', name: 'Rajasthan Royals', aliases: ['rr', 'rajasthan', 'rajasthan royals'] },
  { code: 'PBKS', name: 'Punjab Kings', aliases: ['pbks', 'punjab', 'punjab kings'] },
  { code: 'GT', name: 'Gujarat Titans', aliases: ['gt', 'gujarat', 'gujarat titans'] },
  { code: 'LSG', name: 'Lucknow Super Giants', aliases: ['lsg', 'lucknow', 'super giants'] },
];

const ALL_KNOWN_ALIASES = new Map<string, string[]>();
for (const t of [...INTERNATIONAL_TEAMS, ...IPL_TEAMS]) {
  ALL_KNOWN_ALIASES.set(t.code.toUpperCase(), t.aliases);
}

function isIplMatch(m: MatchRecord): boolean {
  if (m.competitionCategory === 'IPL') return true;
  const s = m.series.toLowerCase();
  return s.includes('indian premier') || /\bipl\b/.test(s);
}

function isInternationalMatch(m: MatchRecord): boolean {
  if (m.competitionCategory === 'INTERNATIONAL') return true;
  return !isIplMatch(m);
}

function matchesTeamCode(teamCode: string, filterCode: string): boolean {
  const a = teamCode.toUpperCase();
  const b = filterCode.toUpperCase();
  if (a === b) return true;
  // Normalize SA <-> RSA
  if ((a === 'SA' && b === 'RSA') || (a === 'RSA' && b === 'SA')) return true;
  return false;
}

function matchesSearchQuery(m: MatchRecord, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const teamAAliases = ALL_KNOWN_ALIASES.get(m.teamA.code.toUpperCase()) ?? [];
  const teamBAliases = ALL_KNOWN_ALIASES.get(m.teamB.code.toUpperCase()) ?? [];

  const haystack = [
    m.teamA.name,
    m.teamB.name,
    m.teamA.shortName,
    m.teamB.shortName,
    m.teamA.code,
    m.teamB.code,
    m.series,
    m.matchNumber,
    m.format,
    m.venue,
    m.city,
    isIplMatch(m) ? 'ipl indian premier league' : 'international',
    ...teamAAliases,
    ...teamBAliases,
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

export function MatchesPage({
  initialStatus = 'ALL',
  title,
  subtitle,
}: MatchesPageProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatchStatus>(initialStatus);
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'T20I' | 'ODI' | 'IPL' | 'TEST'>('ALL');
  const [competitionFilter, setCompetitionFilter] = useState<'ALL' | 'INTERNATIONAL' | 'IPL'>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(9);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode: 'DEMO' | 'REAL' =
    searchParams.get('mode')?.toLowerCase() === 'demo' ? 'DEMO' : 'REAL';

  // Default to REAL API mode (SportScore); Demo Mode remains completely preserved and separate
  const [dataMode, setDataMode] = useState<'DEMO' | 'REAL'>(initialMode);

  useEffect(() => {
    const param = searchParams.get('mode')?.toLowerCase();
    if (param === 'demo') setDataMode('DEMO');
    else if (param === 'real') setDataMode('REAL');
  }, [searchParams]);
  const [realMatches, setRealMatches] = useState<MatchRecord[]>([]);
  const [realUpdated, setRealUpdated] = useState<string | null>(null);
  const [realExcludedCount, setRealExcludedCount] = useState<number>(0);
  const [wsState, setWsState] = useState<'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED'>('DISCONNECTED');
  const [realLoading, setRealLoading] = useState(false);
  const [realError, setRealError] = useState<string | null>(null);

  const { matches: demoMatches, source, error, loading, refetch } = useMatches({
    status: 'ALL',
    format: 'ALL',
  });

  useEffect(() => {
    if (dataMode !== 'REAL') return;
    let cancelled = false;

    const loadReal = (silent = false) => {
      if (!silent) {
        setRealLoading(true);
        setRealError(null);
      }
      apiRequest<
        ApiEnvelope<{
          matches: MatchRecord[];
          fetchedAt?: string;
          excludedCount?: number;
        }>
      >('/api/live-cricket/matches?limit=50')
        .then((res) => {
          if (!cancelled) {
            setRealMatches(res.data.matches ?? []);
            setRealUpdated(res.data.fetchedAt ?? null);
            setRealExcludedCount(res.data.excludedCount ?? 0);
            setRealError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            if (!silent) {
              setRealError(
                err instanceof Error
                  ? err.message
                  : 'SportScore cricket API is currently unavailable. Please try again shortly.'
              );
              setRealMatches([]);
            } else {
              // Keep displaying last received matches on transient refresh failure
              setRealError(
                err instanceof Error
                  ? `${err.message} Showing last received data.`
                  : 'Temporary refresh issue. Showing last received data.'
              );
            }
          }
        })
        .finally(() => {
          if (!cancelled && !silent) setRealLoading(false);
        });
    };

    loadReal(false);

    // Refresh real match list every 60s (matches SportScore Cache-Control: max-age=60) while tab is visible
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadReal(true);
      }
    }, 60_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadReal(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Receive pushed real-match updates immediately via Socket.IO without extra HTTP calls
    const socket = getRealtimeSocket();
    const onConnect = () => {
      if (cancelled) return;
      setWsState('CONNECTED');
      loadReal(true);
    };
    const onDisconnect = () => {
      if (!cancelled) setWsState('DISCONNECTED');
    };
    const onReconnectAttempt = () => {
      if (!cancelled) setWsState('RECONNECTING');
    };
    const onRealMatchUpdated = (payload: { matchId: string; match: MatchRecord }) => {
      if (cancelled || !payload?.match) return;
      setRealMatches((prev) =>
        prev.some((m) => m.id === payload.matchId)
          ? prev.map((m) => (m.id === payload.matchId ? payload.match : m))
          : [payload.match, ...prev]
      );
      setRealUpdated(payload.match.lastUpdated ?? new Date().toISOString());
      setRealError(null);
    };
    const onRealMatchesUpdated = (payload: {
      matches: MatchRecord[];
      fetchedAt?: string;
      excludedCount?: number;
    }) => {
      if (cancelled || !Array.isArray(payload?.matches)) return;
      setRealMatches(payload.matches);
      setRealUpdated(payload.fetchedAt ?? new Date().toISOString());
      if (typeof payload.excludedCount === 'number') {
        setRealExcludedCount(payload.excludedCount);
      }
      setRealError(null);
    };

    if (socket.connected) setWsState('CONNECTED');
    else setWsState('DISCONNECTED');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('real-match:updated', onRealMatchUpdated);
    socket.on('real-matches:updated', onRealMatchesUpdated);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('real-match:updated', onRealMatchUpdated);
      socket.off('real-matches:updated', onRealMatchesUpdated);
    };
  }, [dataMode]);

  // Active dataset depends strictly on selected mode (never mix DEMO & REAL!)
  const activeDataset = dataMode === 'REAL' ? realMatches : demoMatches;
  const activeLoading = dataMode === 'REAL' ? realLoading : loading;

  const teamOptions = useMemo(() => {
    if (dataMode === 'REAL') {
      return [
        ...INTERNATIONAL_TEAMS.map((t) => ({ code: t.code, name: t.name, group: 'International' })),
        ...IPL_TEAMS.map((t) => ({ code: t.code, name: t.name, group: 'IPL' })),
      ];
    }
    const map = new Map<string, string>();
    for (const m of demoMatches) {
      map.set(m.teamA.code, m.teamA.name);
      map.set(m.teamB.code, m.teamB.name);
    }
    return Array.from(map.entries())
      .map(([code, name]) => ({ code, name, group: 'Teams' }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [dataMode, demoMatches]);

  // Unified search + multi-filter evaluation working identically in BOTH DEMO and REAL modes
  // Always prioritise LIVE matches first, then UPCOMING, then COMPLETED
  const filteredMatches = useMemo(() => {
    const statusOrder: Record<MatchStatus, number> = {
      LIVE: 0,
      UPCOMING: 1,
      COMPLETED: 2,
    };
    return activeDataset
      .filter((m) => {
        if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;

        if (competitionFilter === 'IPL' && !isIplMatch(m)) return false;
        if (competitionFilter === 'INTERNATIONAL' && !isInternationalMatch(m)) return false;

        if (formatFilter === 'IPL') {
          if (!isIplMatch(m)) return false;
        } else if (formatFilter === 'T20I') {
          if (m.format !== 'T20I') return false;
        } else if (formatFilter === 'ODI') {
          if (m.format !== 'ODI') return false;
        } else if (formatFilter === 'TEST') {
          if (m.format !== 'TEST') return false;
        }

        if (teamFilter !== 'ALL') {
          const hitA = matchesTeamCode(m.teamA.code, teamFilter);
          const hitB = matchesTeamCode(m.teamB.code, teamFilter);
          if (!hitA && !hitB) return false;
        }

        if (!matchesSearchQuery(m, searchQuery)) return false;

        return true;
      })
      .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));
  }, [activeDataset, statusFilter, formatFilter, competitionFilter, teamFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== 'ALL' ||
    formatFilter !== 'ALL' ||
    competitionFilter !== 'ALL' ||
    teamFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  function clearAllFilters() {
    setStatusFilter('ALL');
    setFormatFilter('ALL');
    setCompetitionFilter('ALL');
    setTeamFilter('ALL');
    setSearchQuery('');
    setVisibleCount(9);
  }

  // Dynamic counts strictly reflecting the active mode
  const liveCount = activeDataset.filter((m) => m.status === 'LIVE').length;
  const upcomingCount = activeDataset.filter((m) => m.status === 'UPCOMING').length;
  const completedCount = activeDataset.filter((m) => m.status === 'COMPLETED').length;

  return (
    <div>
      <section className="glass-subnav border-b border-[#e2e8f0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 pt-8 pb-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
                  {title}
                </h1>
                <div className="inline-flex rounded-[4px] border border-[#cbd5e1] bg-white overflow-hidden text-[11px] font-mono font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setDataMode('DEMO');
                      setSearchParams({ mode: 'demo' }, { replace: true });
                      clearAllFilters();
                    }}
                    className={`px-2.5 py-1 ui-transition ${
                      dataMode === 'DEMO'
                        ? 'bg-[#0f1a2b] text-white'
                        : 'text-[#475569] hover:bg-[#f8fafc]'
                    }`}
                  >
                    DEMO MODE
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDataMode('REAL');
                      setSearchParams({}, { replace: true });
                      setVisibleCount(12);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 ui-transition ${
                      dataMode === 'REAL'
                        ? 'bg-[#0f8a4f] text-white'
                        : 'text-[#475569] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    REAL API
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-[14px] text-[#64748b] max-w-xl">{subtitle}</p>
            </div>

            <div className="flex items-center gap-2.5 text-[12px] font-mono num-tabular">
              <span className="px-2.5 py-1 rounded-[3px] bg-[#e8f6ef] text-[#0c7542] font-semibold">
                {liveCount} live
              </span>
              <span className="px-2.5 py-1 rounded-[3px] bg-[#fef6e7] text-[#9b6206] font-semibold">
                {upcomingCount} upcoming
              </span>
              <span className="px-2.5 py-1 rounded-[3px] bg-[#eef2f6] text-[#334155] font-semibold">
                {completedCount} completed
              </span>
            </div>
          </div>

          {/* Status tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0]">
            <div className="flex items-center gap-5 text-[14px] -mb-[1px]">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'LIVE', label: 'Live' },
                  { id: 'UPCOMING', label: 'Upcoming' },
                  { id: 'COMPLETED', label: 'Completed' },
                ] as { id: 'ALL' | MatchStatus; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`pb-3 font-semibold border-b-[3px] ui-transition ${
                    statusFilter === item.id
                      ? 'border-[#0f8a4f] text-[#0f1722]'
                      : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 pb-2 text-[13px] text-[#475569]">
              <span className="font-mono font-semibold text-[#0f1722]">
                {filteredMatches.length} matching {filteredMatches.length === 1 ? 'match' : 'matches'}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] bg-[#fef2f2] hover:bg-[#fee2e2] border border-[#fecaca] text-[12px] font-semibold text-[#991b1b] ui-transition"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Unified Search + Format + Competition + Team filters (works for BOTH DEMO & REAL modes) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team, IPL, IND, tournament..."
                aria-label="Search matches"
                className="w-full pl-9 pr-8 py-2 rounded-[4px] bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#0f1722]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <Filter className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              <span className="text-[#64748b] text-[12px] shrink-0">Format:</span>
              <select
                value={formatFilter}
                onChange={(e) =>
                  setFormatFilter(e.target.value as 'ALL' | 'T20I' | 'ODI' | 'IPL' | 'TEST')
                }
                aria-label="Filter by match format"
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All Formats</option>
                <option value="TEST">Test</option>
                <option value="ODI">ODI</option>
                <option value="T20I">T20I</option>
                <option value="IPL">IPL</option>
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px] shrink-0">Competition:</span>
              <select
                value={competitionFilter}
                onChange={(e) =>
                  setCompetitionFilter(e.target.value as 'ALL' | 'INTERNATIONAL' | 'IPL')
                }
                aria-label="Filter by competition"
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none truncate"
              >
                <option value="ALL">All (International &amp; IPL)</option>
                <option value="INTERNATIONAL">International Cricket</option>
                <option value="IPL">IPL</option>
              </select>
            </label>

            <label className="flex items-center gap-2 bg-white border border-[#cbd5e1] rounded-[4px] px-3 py-2 text-[13px]">
              <span className="text-[#64748b] text-[12px] shrink-0">Team:</span>
              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                aria-label="Filter by team"
                className="w-full bg-transparent text-[#0f1722] font-medium focus:outline-none"
              >
                <option value="ALL">All Teams</option>
                {dataMode === 'REAL' ? (
                  <>
                    <optgroup label="International Teams">
                      {INTERNATIONAL_TEAMS.map((t) => (
                        <option key={t.code} value={t.code}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="IPL Franchises">
                      {IPL_TEAMS.map((t) => (
                        <option key={t.code} value={t.code}>
                          {t.name}
                        </option>
                      ))}
                    </optgroup>
                  </>
                ) : (
                  teamOptions.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.name}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {dataMode === 'REAL' ? (
          <div className="p-4 rounded-[6px] bg-[#f8fafc] border border-[#b6e3cb] flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#334155]">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0f8a4f]" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[#0f1722]">
                    International (Test, ODI &amp; T20I) and IPL Matches
                  </strong>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10.5px] font-mono font-semibold ${
                      wsState === 'CONNECTED'
                        ? 'bg-[#e8f6ef] text-[#0c7542]'
                        : wsState === 'RECONNECTING'
                          ? 'bg-[#fef6e7] text-[#9b6206]'
                          : 'bg-[#f1f5f9] text-[#475569]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        wsState === 'CONNECTED'
                          ? 'bg-[#0f8a4f]'
                          : wsState === 'RECONNECTING'
                            ? 'bg-[#d97706]'
                            : 'bg-[#94a3b8]'
                      }`}
                    />
                    {wsState === 'CONNECTED'
                      ? 'Live WS'
                      : wsState === 'RECONNECTING'
                        ? 'Reconnecting'
                        : 'Polling'}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#64748b]">
                  Cricket data:{' '}
                  <a
                    href="https://sportscore.com/"
                    target="_blank"
                    rel="noopener"
                    className="font-semibold text-[#0f8a4f] hover:underline"
                  >
                    SportScore
                  </a>
                  {realUpdated &&
                    ` · Updated ${new Date(realUpdated).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                      timeZone: 'Asia/Kolkata',
                    })} IST`}
                  {realExcludedCount > 0 && ` · ${realExcludedCount} non-international/IPL matches filtered out`}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDataMode('DEMO')}
              className="px-3 py-1.5 rounded-[3px] bg-white border border-[#cbd5e1] text-[12px] font-semibold text-[#0f1722]"
            >
              Switch to DEMO Mode
            </button>
          </div>
        ) : (
          <>
            {error && !loading && <BackendNoticeBanner message={error} onRetry={refetch} />}
            <p className="text-[12px] font-mono text-[#64748b]">
              Data Mode: <strong>{source === 'API' ? 'DEMO · Simulated' : 'DEMO · Offline Fallback'}</strong>
            </p>
          </>
        )}

        {activeLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <MatchCardSkeleton key={idx} />
            ))}
          </div>
        ) : dataMode === 'REAL' && realError ? (
          <EmptyStatePanel
            title="Unable to reach SportScore API"
            description={realError}
            actionLabel="Switch to DEMO Mode"
            onAction={() => setDataMode('DEMO')}
          />
        ) : filteredMatches.length === 0 ? (
          <EmptyStatePanel
            title={
              dataMode === 'REAL' && realMatches.length === 0
                ? 'No International Test, ODI, T20I, or IPL matches returned right now'
                : 'No matches match your search and filters'
            }
            description={
              dataMode === 'REAL' && realMatches.length === 0
                ? 'Domestic leagues (BBL, Super Smash, D3, etc.) are intentionally excluded in Real Mode.'
                : 'Try adjusting your search text, status, format, competition, or team filter.'
            }
            actionLabel={hasActiveFilters ? 'Clear Filters' : dataMode === 'REAL' ? 'Switch to DEMO Mode' : undefined}
            onAction={
              hasActiveFilters
                ? clearAllFilters
                : dataMode === 'REAL'
                  ? () => setDataMode('DEMO')
                  : undefined
            }
          />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMatches.slice(0, visibleCount).map((match) => (
                <MatchCard key={match.id} match={match} />
              ))}
            </div>
            {filteredMatches.length > visibleCount && (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + 6)}
                  className="px-4 py-2 rounded-[4px] bg-white hover:bg-[#f8fafc] border border-[#cbd5e1] text-[13px] font-semibold text-[#0f1722]"
                >
                  Show More ({filteredMatches.length - visibleCount} remaining)
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredMatches.length)}
                  className="px-4 py-2 rounded-[4px] bg-[#0f1a2b] text-white text-[13px] font-semibold"
                >
                  View All ({filteredMatches.length})
                </button>
              </div>
            )}
            {dataMode === 'REAL' && (
              <p className="text-[12px] text-[#64748b] text-right">
                Real International T20I, ODI &amp; IPL data ·{' '}
                <a
                  href="https://sportscore.com/"
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-[#0f8a4f] hover:underline"
                >
                  Powered by SportScore
                </a>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
