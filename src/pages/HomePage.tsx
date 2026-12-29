import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarDays, CheckCircle2, Newspaper, Radio, Trophy } from 'lucide-react';
import {
  BackendNoticeBanner,
  MatchCardSkeleton,
} from '../components/common/StateFeedback';
import { MatchCard } from '../components/match/MatchCard';
import { WinProbabilityBar } from '../components/match/WinProbabilityBar';
import { getMatchWinProbability } from '../utils/winProbability';
import { getRealtimeSocket } from '../realtime/socketClient';
import { apiRequest, type ApiEnvelope } from '../services/apiClient';
import { cricketHubService, type NewsResponse, type PlayersResponse } from '../services/cricketHubService';
import type { MatchRecord } from '../types/cricket';

export function HomePage() {
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [wsState, setWsState] = useState<'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED'>('DISCONNECTED');
  const [leaders, setLeaders] = useState<PlayersResponse | null>(null);
  const [news, setNews] = useState<NewsResponse | null>(null);

  const loadRealMatches = useCallback((silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    apiRequest<ApiEnvelope<{ matches: MatchRecord[]; fetchedAt?: string }>>(
      '/api/live-cricket/matches?limit=50'
    )
      .then((res) => {
        setMatches(res.data.matches ?? []);
        setLastUpdatedAt(res.data.fetchedAt ?? new Date().toISOString());
        setError(null);
      })
      .catch((err) => {
        if (!silent) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load live cricket matches from SportScore right now.'
          );
          setMatches([]);
        } else {
          // Keep showing last good match data on transient background failures
          setError(
            err instanceof Error
              ? `${err.message} Showing last received data.`
              : 'Temporary refresh issue. Showing last received data.'
          );
        }
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadRealMatches(false);

    // Fallback refresh every 60s while tab is visible (keeps data fresh even if WS is blocked)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadRealMatches(true);
      }
    }, 60_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadRealMatches(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Receive pushed real-match updates immediately via shared Socket.IO stream
    const socket = getRealtimeSocket();
    const onConnect = () => {
      setWsState('CONNECTED');
      loadRealMatches(true);
    };
    const onDisconnect = () => setWsState('DISCONNECTED');
    const onReconnectAttempt = () => setWsState('RECONNECTING');
    const onRealMatchUpdated = (payload: { matchId: string; match: MatchRecord }) => {
      if (!payload?.match) return;
      setMatches((prev) =>
        prev.some((m) => m.id === payload.matchId)
          ? prev.map((m) => (m.id === payload.matchId ? payload.match : m))
          : [payload.match, ...prev]
      );
      setLastUpdatedAt(payload.match.lastUpdated ?? new Date().toISOString());
      setError(null);
    };
    const onRealMatchesUpdated = (payload: { matches: MatchRecord[]; fetchedAt?: string }) => {
      if (!Array.isArray(payload?.matches)) return;
      setMatches(payload.matches);
      setLastUpdatedAt(payload.fetchedAt ?? new Date().toISOString());
      setError(null);
    };

    if (socket.connected) setWsState('CONNECTED');
    else setWsState('DISCONNECTED');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('real-match:updated', onRealMatchUpdated);
    socket.on('real-matches:updated', onRealMatchesUpdated);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('real-match:updated', onRealMatchUpdated);
      socket.off('real-matches:updated', onRealMatchesUpdated);
    };
  }, [loadRealMatches]);

  useEffect(() => {
    let cancelled = false;
    cricketHubService
      .fetchPlayers()
      .then((res) => {
        if (!cancelled) setLeaders(res);
      })
      .catch(() => {
        if (!cancelled) setLeaders(null);
      });
    cricketHubService
      .fetchNews()
      .then((res) => {
        if (!cancelled) setNews(res);
      })
      .catch(() => {
        if (!cancelled) setNews(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Strictly real SportScore matches — never mix Demo Mode matches here
  const liveMatches = matches.filter((m) => m.status === 'LIVE');
  const upcomingMatches = matches.filter((m) => m.status === 'UPCOMING');
  const completedMatches = matches.filter((m) => m.status === 'COMPLETED');

  return (
    <div>
      {error && !loading && (
        <div className="bg-[#f3f5f8] border-b border-[#e2e8f0]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-2.5">
            <BackendNoticeBanner message={error} onRetry={() => loadRealMatches(false)} compact />
          </div>
        </div>
      )}

      {/* TROPHY AURA CINEMATIC HERO (Dark: Trophy · Light: Cricket Stadium) */}
      <section className="kbz-trophy-hero text-[#F5F8FF] border-b">
        <img
          src="/assets/trophy-aura-hero.jpg"
          alt=""
          aria-hidden="true"
          className="kbz-trophy-hero-img absolute inset-0 w-full h-full pointer-events-none select-none z-0"
        />
        <img
          src="/assets/stadium-light-hero.jpg"
          alt=""
          aria-hidden="true"
          className="kbz-stadium-light-img absolute inset-0 w-full h-full pointer-events-none select-none z-0"
        />
        <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 min-h-[250px] sm:min-h-[300px] lg:min-h-[340px] py-10 sm:py-12 flex flex-col justify-center gap-6">
          <div className="space-y-3 max-w-xl">
            <h1
              aria-label="Every Ball. Every Moment. Every Fan."
              className="kbz-hero-tagline-royal text-[25px] sm:text-[32px] lg:text-[37px] text-[#F5F8FF] drop-shadow-[0_2px_16px_rgba(5,9,20,0.65)]"
            >
              <span aria-hidden="true">
                <span className="kbz-hero-tagline-cap">E</span>very{' '}
                <span className="kbz-hero-tagline-cap">B</span>all.{' '}
                <span className="kbz-hero-tagline-cap">E</span>very{' '}
                <span className="kbz-hero-tagline-cap">M</span>oment.{' '}
                <span className="kbz-hero-tagline-cap">E</span>very{' '}
                <span className="kbz-hero-tagline-cap">F</span>an.
              </span>
            </h1>
            <p className="text-[14.5px] sm:text-[15.5px] font-normal text-[#DCE5F2] leading-relaxed max-w-lg drop-shadow-[0_1px_10px_rgba(5,9,20,0.75)]">
              Live cricket scores, scorecards, ball-by-ball commentary, player statistics, series schedules, and rankings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/matches"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] bg-gradient-to-r from-[#1677FF] to-[#4B7BFF] hover:from-[#2E8BFF] hover:to-[#6290FF] text-white text-[13.5px] font-semibold shadow-[0_4px_18px_rgba(22,119,255,0.38)] ui-transition"
            >
              Browse Matches
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/players"
              className="kbz-trophy-hero-secondary-btn inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[6px] bg-[#101D32]/85 hover:bg-[#162743] border border-[#263B5B] hover:border-[#00A6FF]/60 text-[#F5F8FF] text-[13.5px] font-medium backdrop-blur-sm ui-transition"
            >
              Player Stats
            </Link>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-10 space-y-12">
        {loading && matches.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <MatchCardSkeleton key={idx} />
            ))}
          </div>
        ) : (
          <>
            {/* 1. Featured Live Matches (genuine SportScore live matches only) */}
            <section aria-labelledby="live-matches-heading" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d6dde6] pb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Radio className="w-5 h-5 text-[#0f8a4f]" />
                  <h2 id="live-matches-heading" className="text-[24px] sm:text-[27px] font-bold uppercase tracking-[0.03em] text-[#0f1722]">
                    Featured Live Matches
                  </h2>
                  <a
                    href="https://sportscore.com/"
                    target="_blank"
                    rel="noopener"
                    className="text-[11px] font-mono text-[#64748b] hover:text-[#0f8a4f] hover:underline"
                  >
                    Cricket data: SportScore
                  </a>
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
                  {lastUpdatedAt && (
                    <span className="text-[11px] font-mono text-[#64748b]">
                      Updated{' '}
                      {new Date(lastUpdatedAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      IST
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <Link
                    to="/matches?mode=demo"
                    className="text-[12px] font-medium text-[#64748b] hover:text-[#0f1722] hover:underline"
                  >
                    Demo Mode
                  </Link>
                  <Link to="/live" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0f8a4f] hover:underline">
                    View All <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
              {liveMatches.length === 0 ? (
                <div className="glass-light rounded-[6px] p-6 text-center text-[13px] text-[#64748b]">
                  No live matches currently. Check back when a match begins.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {liveMatches.map((match) => (
                      <MatchCard key={match.id} match={match} />
                    ))}
                  </div>
                  {liveMatches.some((m) => getMatchWinProbability(m) !== null) && (
                    <div className="pt-1 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.06em] text-[#64748b]">
                        <span className="font-semibold" style={{ color: 'var(--rb-accent)' }}>
                          Live Match Winning Probability
                        </span>
                        <span>Estimated from current live scores &amp; wickets</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {liveMatches.map((match) => (
                          <WinProbabilityBar key={`wp-${match.id}`} match={match} variant="compact" />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. Upcoming Matches */}
            <section aria-labelledby="upcoming-matches-heading" className="space-y-4">
              <div className="flex items-end justify-between gap-4 border-b border-[#d6dde6] pb-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-[#b87508]" />
                  <h2 id="upcoming-matches-heading" className="text-[24px] sm:text-[27px] font-bold uppercase tracking-[0.03em] text-[#0f1722]">
                    Upcoming Matches
                  </h2>
                </div>
                <Link to="/matches" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0f8a4f] hover:underline">
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {upcomingMatches.length === 0 ? (
                <div className="glass-light rounded-[6px] p-6 text-center text-[13px] text-[#64748b]">
                  No upcoming fixtures scheduled.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {upcomingMatches.map((match) => (
                    <MatchCard key={match.id} match={match} />
                  ))}
                </div>
              )}
            </section>

            {/* 3. Recent Results */}
            <section aria-labelledby="completed-matches-heading" className="space-y-4">
              <div className="flex items-end justify-between gap-4 border-b border-[#d6dde6] pb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#475569]" />
                  <h2 id="completed-matches-heading" className="text-[24px] sm:text-[27px] font-bold uppercase tracking-[0.03em] text-[#0f1722]">
                    Recent Results
                  </h2>
                </div>
                <Link to="/matches" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0f8a4f] hover:underline">
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {completedMatches.length === 0 ? (
                <div className="glass-light rounded-[6px] p-6 text-center text-[13px] text-[#64748b]">
                  No completed results available yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {completedMatches.map((match) => (
                    <MatchCard key={match.id} match={match} />
                  ))}
                </div>
              )}
            </section>

            {/* 4. Player Performance Highlights */}
            {leaders && (leaders.topBatters.length > 0 || leaders.topBowlers.length > 0) && (
              <section aria-labelledby="player-highlights-heading" className="space-y-4">
                <div className="flex items-end justify-between gap-4 border-b border-[#d6dde6] pb-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-[#0f8a4f]" />
                    <h2 id="player-highlights-heading" className="text-[24px] sm:text-[27px] font-bold uppercase tracking-[0.03em] text-[#0f1722]">
                      Player Performance Highlights (DEMO)
                    </h2>
                  </div>
                  <Link to="/players" className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0f8a4f] hover:underline">
                    Full Stats <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="glass-light rounded-[6px] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#0f1a2b] text-white text-[13px] font-bold">
                      Leading Run Scorers
                    </div>
                    <ul className="divide-y divide-[#eef2f6]">
                      {leaders.topBatters.slice(0, 3).map((p, idx) => (
                        <li key={p.id} className="px-4 py-3 flex items-center justify-between text-[13.5px]">
                          <div>
                            <span className="font-mono text-[#64748b] mr-2">#{idx + 1}</span>
                            <Link to={`/players/${p.id}`} className="font-semibold text-[#0f1722] hover:text-[#0f8a4f] hover:underline">
                              {p.name}
                            </Link>
                            <span className="ml-2 text-[12px] text-[#64748b]">{p.team}</span>
                          </div>
                          <span className="font-mono font-bold text-[#0f8a4f]">{p.runs} runs</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="glass-light rounded-[6px] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#0f1a2b] text-white text-[13px] font-bold">
                      Leading Wicket Takers
                    </div>
                    <ul className="divide-y divide-[#eef2f6]">
                      {leaders.topBowlers.slice(0, 3).map((p, idx) => (
                        <li key={p.id} className="px-4 py-3 flex items-center justify-between text-[13.5px]">
                          <div>
                            <span className="font-mono text-[#64748b] mr-2">#{idx + 1}</span>
                            <Link to={`/players/${p.id}`} className="font-semibold text-[#0f1722] hover:text-[#0f8a4f] hover:underline">
                              {p.name}
                            </Link>
                            <span className="ml-2 text-[12px] text-[#64748b]">{p.team}</span>
                          </div>
                          <span className="font-mono font-bold text-[#b87508]">{p.wickets} wkts</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* 5 & 6. Quick Access: Series, Rankings (Top Stories hidden when no verified articles) */}
      <section className="bg-white/60 border-t border-[#e2e8f0]">
        <div className={`max-w-[1320px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 gap-4 ${news?.configured && news.articles.length > 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {news?.configured && news.articles.length > 0 && (
            <Link to="/news" className="group p-5 rounded-[6px] bg-white border border-[#e2e8f0] hover:border-[#0f8a4f] ui-transition space-y-2">
              <Newspaper className="w-5 h-5 text-[#0f8a4f]" />
              <h3 className="text-[15px] font-bold text-[#0f1722]">Top Stories & Cricket News</h3>
              <p className="text-[13px] text-[#64748b] line-clamp-2">{news.articles[0].title}</p>
            </Link>
          )}
          <Link to="/series" className="group p-5 rounded-[6px] bg-white border border-[#e2e8f0] hover:border-[#0f8a4f] ui-transition space-y-2">
            <CalendarDays className="w-5 h-5 text-[#0f8a4f]" />
            <h3 className="text-[15px] font-bold text-[#0f1722]">Series & Tournaments</h3>
            <p className="text-[13px] text-[#64748b]">Track ongoing tours, leagues, and upcoming schedules.</p>
          </Link>
          <Link to="/rankings" className="group p-5 rounded-[6px] bg-white border border-[#e2e8f0] hover:border-[#b87508] ui-transition space-y-2">
            <Trophy className="w-5 h-5 text-[#b87508]" />
            <h3 className="text-[15px] font-bold text-[#0f1722]">Cricket Rankings</h3>
            <p className="text-[13px] text-[#64748b]">Team standings and leading batters, bowlers & all-rounders.</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
