import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { EmptyStatePanel } from '../components/common/StateFeedback';
import { FormatTag } from '../components/common/StatusBadge';
import { TeamBadge } from '../components/common/TeamBadge';
import {
  cricketHubService,
  type PlayerAggregate,
  type PlayerFormatSplit,
} from '../services/cricketHubService';

export function PlayerProfilePage() {
  const { playerId } = useParams<{ playerId: string }>();
  const [player, setPlayer] = useState<PlayerAggregate | null>(null);
  const [formatBreakdown, setFormatBreakdown] = useState<PlayerFormatSplit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!playerId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    cricketHubService
      .fetchPlayerById(playerId)
      .then((res) => {
        if (!cancelled) {
          setPlayer(res.player);
          setFormatBreakdown(res.formatBreakdown ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Player not found.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [playerId]);

  if (loading) {
    return <CricketBallLoader label="Loading player profile..." />;
  }

  if (error || !player) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12">
        <EmptyStatePanel
          title="Player profile not found"
          description={error ?? 'No stored match records found for this player.'}
        />
        <div className="mt-4 text-center">
          <Link to="/players" className="text-[14px] font-semibold text-[#0f8a4f] hover:underline">
            Back to Player Stats
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <section className="glass-dark text-white border-b">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <Link
            to="/players"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#b4c4d8] hover:text-white ui-transition"
          >
            <ArrowLeft className="w-4 h-4" />
            All Player Stats
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <PlayerAvatar name={player.name} teamCode={player.teamCode} role={player.role} size="lg" />
              <div>
                <div className="flex items-center gap-2.5">
                  <TeamBadge
                    team={{
                      id: player.teamCode,
                      name: player.team,
                      shortName: player.teamCode,
                      code: player.teamCode,
                      accentHex: '#0f8a4f',
                    }}
                    size="sm"
                    onDark
                  />
                  <span className="text-[13px] font-medium text-[#cbd5e1]">{player.team}</span>
                </div>
                <h1 className="mt-1 text-[26px] sm:text-[32px] font-bold leading-tight text-white">
                  {player.name}
                </h1>
                <p className="mt-1 text-[13.5px] text-[#a8b8cd]">
                  {player.role} · Batting Style: Not available · Bowling Style: Not available
                </p>
              </div>
            </div>

            <span className="font-mono text-[11px] font-medium px-2.5 py-1 rounded-[3px] bg-white/10 text-[#cbd5e1]">
              Simulated Match Data
            </span>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Matches', value: `${player.matches}` },
            { label: 'Runs', value: `${player.runs}` },
            { label: 'Highest', value: player.battingInnings > 0 ? `${player.highestScore}${player.highestNotOut ? '*' : ''}` : '—' },
            { label: 'Strike Rate', value: player.strikeRate !== null ? player.strikeRate.toFixed(1) : '—' },
            { label: 'Wickets', value: `${player.wickets}` },
            { label: 'Best Bowling', value: player.bestBowling ?? '—' },
          ].map((stat) => (
            <div key={stat.label} className="glass-light rounded-[6px] p-4">
              <div className="text-[12px] text-[#64748b]">{stat.label}</div>
              <div className="mt-1 text-[22px] font-bold text-[#0f1722] num-tabular">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        {/* Format-wise Statistics Table (strictly from recorded matches) */}
        {formatBreakdown.length > 0 && (
          <div className="glass-light rounded-[6px] overflow-hidden">
            <div className="px-5 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[#0f1722]">Format-Wise Statistics</h2>
              <span className="text-[11.5px] text-[#64748b]">
                Official career totals require a live stats API
              </span>
            </div>
            <div className="overflow-x-auto scroll-slim">
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase text-[#64748b]">
                    <th className="py-2.5 px-5">Format</th>
                    <th className="py-2.5 px-3 text-right">Mat</th>
                    <th className="py-2.5 px-3 text-right">Runs</th>
                    <th className="py-2.5 px-3 text-right">HS</th>
                    <th className="py-2.5 px-3 text-right">SR</th>
                    <th className="py-2.5 px-3 text-right">Wkts</th>
                    <th className="py-2.5 px-5 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f6]">
                  {formatBreakdown.map((f) => (
                    <tr key={f.format}>
                      <td className="py-2.5 px-5 font-semibold text-[#0f1722]">
                        <FormatTag format={f.format} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{f.matches}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0f8a4f]">{f.runs}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{f.highestScore}</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {f.strikeRate !== null ? f.strikeRate.toFixed(1) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#b87508]">{f.wickets}</td>
                      <td className="py-2.5 px-5 text-right font-mono">
                        {f.economy !== null ? f.economy.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Recent Performance Mini Bar Chart */}
        {player.matchHistory.length > 0 && (() => {
          const maxRuns = Math.max(...player.matchHistory.map((m) => m.batting?.runs ?? 0), 10);
          return (
            <div className="glass-light rounded-[6px] p-5 space-y-3">
              <h2 className="text-[14px] font-bold text-[#0f1722]">Recent Batting Chart</h2>
              <div className="flex items-end gap-4 h-28 border-b border-[#e2e8f0] pb-2">
                {player.matchHistory.map((m) => {
                  const r = m.batting?.runs ?? 0;
                  const pct = Math.max(4, Math.round((r / maxRuns) * 100));
                  return (
                    <div key={m.matchId} className="flex flex-col items-center gap-1 flex-1 max-w-[80px] h-full justify-end">
                      <span className="font-mono text-[11px] font-bold text-[#0f1722]">{r}</span>
                      <div className="w-full bg-[#0f8a4f] rounded-t-[3px]" style={{ height: `${pct}%` }} />
                      <span className="text-[10.5px] font-mono text-[#64748b] truncate w-full text-center">
                        {m.format}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="glass-light rounded-[6px] overflow-hidden">
          <div className="px-5 py-3.5 bg-[#0f1a2b] text-white">
            <h2 className="text-[15px] font-bold">Recorded Match Performances</h2>
          </div>
          <div className="overflow-x-auto scroll-slim">
            <table className="w-full text-left border-collapse min-w-[640px] text-[13.5px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11.5px] font-semibold uppercase text-[#64748b]">
                  <th className="py-3 px-4">Match</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Batting</th>
                  <th className="py-3 px-4">Bowling</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f6]">
                {player.matchHistory.map((h) => (
                  <tr key={h.matchId} className="hover:bg-[#f8fafc] ui-transition">
                    <td className="py-3 px-4 font-semibold text-[#0f1722]">
                      <Link
                        to={`/matches/${h.matchId}`}
                        className="text-[#0f8a4f] hover:underline"
                      >
                        {h.matchLabel}
                      </Link>
                      <div className="text-[12px] font-normal text-[#64748b]">{h.series}</div>
                    </td>
                    <td className="py-3 px-3">
                      <FormatTag format={h.format} />
                    </td>
                    <td className="py-3 px-3 font-mono text-[#475569]">{h.dateLabel}</td>
                    <td className="py-3 px-3 font-mono text-[#0f1722]">
                      {h.batting
                        ? `${h.batting.runs}${h.batting.isOut ? '' : '*'} (${h.batting.balls}b · SR ${h.batting.strikeRate.toFixed(1)})`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#334155]">
                      {h.bowling
                        ? `${h.bowling.wickets}/${h.bowling.runs} (${h.bowling.overs} ov · Econ ${h.bowling.economy.toFixed(2)})`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
