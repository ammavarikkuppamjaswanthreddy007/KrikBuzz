import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { useAuth } from '../contexts/AuthContext';
import {
  predictionService,
  type GenuineLeaderboardResponse,
} from '../services/predictionService';

export function LeaderboardPage() {
  const { token, isAuthenticated } = useAuth();
  const [scope, setScope] = useState<'ALL_TIME' | 'TOURNAMENT'>('ALL_TIME');
  const [selectedSeries, setSelectedSeries] = useState<string>('');
  const [data, setData] = useState<GenuineLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    predictionService
      .fetchLeaderboard({
        scope,
        series: scope === 'TOURNAMENT' ? selectedSeries || undefined : undefined,
        token,
      })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (scope === 'TOURNAMENT' && !selectedSeries && res.availableSeries.length > 0) {
          setSelectedSeries(res.availableSeries[0]);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, selectedSeries, token]);

  const rules = data?.scoringRules ?? {
    MATCH_WINNER: 10,
    TOP_BATTER: 15,
    TOP_BOWLER: 15,
    FIRST_INNINGS_SCORE: 10,
  };

  return (
    <div>
      <section className="glass-dark text-white border-b">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#f4b942]" />
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] leading-[1.02]">
                  Fan Leaderboard
                </h1>
              </div>
              <p className="mt-1.5 text-[14px] text-[#9cb0c9] max-w-xl">
                Genuine rankings calculated strictly from real submitted predictions in the database.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#16243a] p-1 rounded-[4px] border border-[#243854]">
                {(
                  [
                    { id: 'ALL_TIME', label: 'All-Time' },
                    { id: 'TOURNAMENT', label: 'Tournament / Series' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setScope(item.id)}
                    className={`px-3 py-1.5 rounded-[3px] text-[12px] font-semibold ui-transition ${
                      scope === item.id
                        ? 'bg-[#16a35e] text-white'
                        : 'text-[#b4c4d8] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Transparent Points System */}
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono">
            <span className="text-[#9cb0c9] mr-1">Points System:</span>
            <span className="px-2.5 py-1 rounded-[3px] bg-white/10 border border-white/15">
              Match Winner <strong>+{rules.MATCH_WINNER}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[3px] bg-white/10 border border-white/15">
              Top Batter <strong>+{rules.TOP_BATTER}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[3px] bg-white/10 border border-white/15">
              Top Bowler <strong>+{rules.TOP_BOWLER}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-[3px] bg-white/10 border border-white/15">
              1st Inn Score <strong>+{rules.FIRST_INNINGS_SCORE}</strong>
            </span>
          </div>

          {/* Logged-in user's own ranking summary */}
          {isAuthenticated && data?.myStanding && (
            <div className="p-4 rounded-[6px] bg-[#0d2f22] border border-[#1fb86c]/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[18px] font-extrabold text-[#2dd483]">
                  #{data.myStanding.rank}
                </span>
                <div>
                  <div className="text-[14px] font-bold text-white">
                    Your Ranking · {data.myStanding.username}
                  </div>
                  <div className="text-[12px] text-[#b4e4cb]">
                    {data.myStanding.correctPredictions} correct out of {data.myStanding.totalPredictions} predictions
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-5 font-mono text-[13px]">
                <div>
                  <span className="text-[#9cb0c9] block text-[10px] uppercase">Points</span>
                  <span className="font-bold text-white text-[16px]">{data.myStanding.totalPoints}</span>
                </div>
                <div>
                  <span className="text-[#9cb0c9] block text-[10px] uppercase">Accuracy</span>
                  <span className="font-bold text-[#2dd483] text-[16px]">
                    {data.myStanding.accuracy.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
        {scope === 'TOURNAMENT' && (data?.availableSeries?.length ?? 0) > 0 && (
          <label className="inline-flex flex-wrap items-center gap-2.5 bg-white border border-[#cbd5e1] rounded-[5px] px-3.5 py-2 text-[13px]">
            <span className="font-semibold text-[#475569]">Tournament / Series:</span>
            <select
              value={selectedSeries}
              onChange={(e) => setSelectedSeries(e.target.value)}
              className="bg-transparent font-bold text-[#0f1722] focus:outline-none"
            >
              {(data?.availableSeries ?? []).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}

        {loading ? (
          <CricketBallLoader label="Loading Fan Leaderboard..." />
        ) : error ? (
          <EmptyStatePanel title="Unable to load leaderboard" description={error} />
        ) : !data || data.entries.length === 0 ? (
          <EmptyStatePanel
            title="No genuine prediction rankings yet"
            description="Submit predictions on matches to appear on the Fan Leaderboard. No fake users or fabricated points are shown."
            actionLabel="Go to Predictions"
            onAction={() => {
              window.location.href = '/predictions';
            }}
          />
        ) : (
          <div className="glass-light rounded-[6px] overflow-hidden">
            <div className="overflow-x-auto scroll-slim">
              <table className="w-full text-left border-collapse min-w-[660px] text-[13.5px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
                    <th className="py-3 px-4 w-20">Rank</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-3 text-right">Total Points</th>
                    <th className="py-3 px-3 text-right">Correct</th>
                    <th className="py-3 px-3 text-right">Total Predictions</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f6]">
                  {data.entries.map((entry) => (
                    <tr
                      key={entry.userId}
                      className={`hover:bg-[#f8fafc] ui-transition ${
                        entry.isCurrentUser ? 'bg-[#e8f6ef]/55' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-[4px] font-mono font-bold text-[13px] ${
                            entry.rank === 1
                              ? 'bg-[#fef6e7] border border-[#f2d49b] text-[#9b6206]'
                              : entry.rank === 2
                                ? 'bg-[#eef2f6] border border-[#cbd5e1] text-[#334155]'
                                : entry.rank === 3
                                  ? 'bg-[#f8ece6] border border-[#e3c6b6] text-[#8a4b2a]'
                                  : 'text-[#475569]'
                          }`}
                        >
                          {entry.rank}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            name={entry.username}
                            teamCode={entry.favoriteTeamCode}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#0f1722] truncate flex items-center gap-2">
                              {entry.username}
                              {entry.isCurrentUser && (
                                <span className="px-1.5 py-0.5 rounded-[2px] bg-[#0f8a4f] text-white text-[10px] font-mono uppercase">
                                  You
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-[#64748b]">
                              @{entry.handle} · {entry.favoriteTeamCode}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono num-tabular font-bold text-[#0f1722]">
                        {entry.totalPoints}
                      </td>
                      <td className="py-3 px-3 text-right font-mono num-tabular font-semibold text-[#0c7542]">
                        {entry.correctPredictions}
                      </td>
                      <td className="py-3 px-3 text-right font-mono num-tabular text-[#475569]">
                        {entry.totalPredictions}
                      </td>
                      <td className="py-3 px-4 text-right font-mono num-tabular font-semibold text-[#0f8a4f]">
                        {entry.accuracy.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="text-right">
          <Link to="/predictions" className="text-[13px] font-semibold text-[#0f8a4f] hover:underline">
            Make a Prediction →
          </Link>
        </div>
      </div>
    </div>
  );
}
