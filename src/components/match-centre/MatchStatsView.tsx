import { Info } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';
import { RunWormChart } from '../match/RunWormChart';
import { MomentumTracker } from './MomentumTracker';

interface MatchStatsViewProps {
  match: MatchRecord;
}

export function MatchStatsView({ match }: MatchStatsViewProps) {
  const stats = match.stats;
  const scorecards = match.scorecards ?? [];

  const allBatters = scorecards
    .flatMap((sc) =>
      sc.batters.map((b) => ({
        ...b,
        teamShort: sc.battingTeamName.slice(0, 3).toUpperCase(),
      }))
    )
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 6);
  const maxBatRuns = Math.max(...allBatters.map((b) => b.runs), 1);

  const allBowlers = scorecards
    .flatMap((sc) => sc.bowlers)
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
    .slice(0, 6);
  const maxWickets = Math.max(...allBowlers.map((b) => b.wickets), 1);

  const allFow = scorecards.flatMap((sc) =>
    sc.fallOfWickets.map((f) => ({ ...f, team: sc.battingTeamName }))
  );

  // Genuine boundary totals derived strictly from recorded scorecard rows
  const totalFours = scorecards.reduce(
    (sum, sc) => sum + sc.batters.reduce((s, b) => s + b.fours, 0),
    0
  );
  const totalSixes = scorecards.reduce(
    (sum, sc) => sum + sc.batters.reduce((s, b) => s + b.sixes, 0),
    0
  );

  // Fallback for real SportScore matches (or any match without detailed phase/worm analytics)
  if (!stats && scorecards.length === 0 && match.innings.length === 0) {
    return (
      <div className="glass-light rounded-[6px] p-10 text-center space-y-1.5">
        <p className="text-[14px] font-semibold text-[#0f1722]">
          Match statistics not available yet
        </p>
        <p className="text-[12.5px] text-[#64748b] max-w-md mx-auto">
          Batting, bowling, and team comparison statistics appear once match data becomes available.
        </p>
      </div>
    );
  }

  const teamASum = stats
    ? stats.scoringBreakdown.teamA.dots +
      stats.scoringBreakdown.teamA.singlesDoubles +
      stats.scoringBreakdown.teamA.fours +
      stats.scoringBreakdown.teamA.sixes
    : 0;
  const teamBSum = stats
    ? stats.scoringBreakdown.teamB.dots +
      stats.scoringBreakdown.teamB.singlesDoubles +
      stats.scoringBreakdown.teamB.fours +
      stats.scoringBreakdown.teamB.sixes
    : 0;

  const pct = (part: number, total: number) =>
    total > 0 ? `${((part / total) * 100).toFixed(1)}%` : '0%';

  const recentOvers = [...(match.currentCrease?.recentOvers ?? [])].reverse();
  const maxOverRuns = Math.max(...recentOvers.map((o) => o.runsConceded), 6);

  return (
    <div className="space-y-6">
      {/* Genuine Team Score & Run Rate Comparison (works for BOTH real SportScore & demo!) */}
      {match.innings.length > 0 && (
        <div className="glass-light rounded-[6px] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-bold">Team Score &amp; Run Rate Comparison</h3>
            <span className="font-mono text-[11px] text-[#9cb0c9]">
              {scorecards.length > 0 ? `${totalFours}×4 · ${totalSixes}×6 recorded` : 'Score summary'}
            </span>
          </div>
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {match.innings.map((inn, idx) => {
              const team = inn.battingTeamId === match.teamA.id ? match.teamA : match.teamB;
              return (
                <div
                  key={`${inn.battingTeamId}-${idx}`}
                  className="p-4 rounded-[5px] bg-[#f8fafc] border border-[#e2e8f0] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-[12px] font-semibold text-[#64748b]">{team.name}</div>
                    <div className="text-[22px] font-bold text-[#0f1722] num-tabular">
                      {inn.runs}/{inn.wickets}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[12px] text-[#475569] num-tabular">
                    <div>{inn.overs} ov</div>
                    <div className="font-bold text-[#0f8a4f]">RR {inn.runRate.toFixed(2)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Existing rich charts for matches that include phase/runCurve data */}
      {stats && (
        <>
          <MomentumTracker match={match} />
          <RunWormChart match={match} />
        </>
      )}

      {/* Runs per Over Bar Chart (strictly from recent overs) */}
      {recentOvers.length > 0 && (
        <div className="glass-light rounded-[6px] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-bold">Runs per Recent Over</h3>
              <p className="text-[11px] text-[#9cb0c9]">
                Actual runs conceded in recent overs (amber marks wicket overs)
              </p>
            </div>
            <span className="font-mono text-[11px] text-[#c3d0e0]">
              {recentOvers.length} overs shown
            </span>
          </div>
          <div className="p-4 sm:p-5">
            <div className="flex items-end gap-3 h-36 border-b border-[#e2e8f0] pb-2 px-1">
              {recentOvers.map((ov) => {
                const heightPct = Math.max(8, Math.round((ov.runsConceded / maxOverRuns) * 100));
                return (
                  <div
                    key={ov.overNumber}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-[36px]"
                  >
                    <span className="font-mono text-[11px] font-bold text-[#0f1722] num-tabular">
                      {ov.runsConceded}
                    </span>
                    <div
                      className={`w-full max-w-[44px] rounded-t-[3px] transition-all duration-300 ${
                        ov.wicketsTaken > 0 ? 'bg-[#b87508]' : 'bg-[#0f8a4f]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`Over ${ov.overNumber} (${ov.bowler}): ${ov.runsConceded} runs, ${ov.wicketsTaken} wicket(s)`}
                    />
                    <span className="font-mono text-[10px] text-[#64748b]">
                      Ov {ov.overNumber}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Batting & Bowling Performance Bars (works for BOTH real SportScore & demo!) */}
      {(allBatters.length > 0 || allBowlers.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {allBatters.length > 0 && (
            <div className="glass-light rounded-[6px] p-4 sm:p-5 space-y-3.5">
              <div>
                <h3 className="text-[14px] font-bold text-[#0f1722]">Top Batting Performances</h3>
                <p className="text-[12px] text-[#64748b]">Runs, balls, boundaries &amp; strike rate</p>
              </div>
              <div className="space-y-3">
                {allBatters.map((b) => (
                  <div key={`${b.teamShort}-${b.id}`} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px] gap-2">
                      <span className="font-semibold text-[#0f1722] truncate">
                        {b.name}{' '}
                        <span className="font-mono text-[10px] text-[#64748b]">({b.teamShort})</span>
                      </span>
                      <span className="font-mono num-tabular font-bold text-[#0f8a4f] shrink-0">
                        {b.runs} ({b.balls}b · {b.fours}×4 · {b.sixes}×6 · SR {b.strikeRate.toFixed(0)})
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#eef2f6] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full bg-[#0f8a4f] rounded-[2px]"
                        style={{ width: `${Math.max(4, Math.round((b.runs / maxBatRuns) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {allBowlers.length > 0 && (
            <div className="glass-light rounded-[6px] p-4 sm:p-5 space-y-3.5">
              <div>
                <h3 className="text-[14px] font-bold text-[#0f1722]">Top Bowling Performances</h3>
                <p className="text-[12px] text-[#64748b]">Wickets taken, overs &amp; economy</p>
              </div>
              <div className="space-y-3">
                {allBowlers.map((bw) => (
                  <div key={`${bw.id}-${bw.overs}`} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px] gap-2">
                      <span className="font-semibold text-[#0f1722] truncate">{bw.name}</span>
                      <span className="font-mono num-tabular font-bold text-[#b87508] shrink-0">
                        {bw.wickets}/{bw.runs} ({bw.overs} ov · Econ {bw.economy.toFixed(2)})
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#eef2f6] rounded-[2px] overflow-hidden">
                      <div
                        className="h-full bg-[#b87508] rounded-[2px]"
                        style={{ width: `${Math.max(6, Math.round((bw.wickets / maxWickets) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Wicket Timeline */}
      {allFow.length > 0 && (
        <div className="glass-light rounded-[6px] p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-[14px] font-bold text-[#0f1722]">Wicket Timeline</h3>
            <p className="text-[12px] text-[#64748b]">Fall of wickets in chronological order</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {allFow.map((w, idx) => (
              <div
                key={`${w.team}-${w.wicketNumber}-${idx}`}
                className="px-3 py-1.5 rounded-[4px] bg-[#fef6e7] border border-[#f2d49b] text-[12px] flex items-center gap-2"
              >
                <span className="font-mono font-bold text-[#9b6206]">{w.score}</span>
                <span className="text-[#0f1722] font-medium">{w.batter}</span>
                <span className="font-mono text-[10px] text-[#64748b]">Ov {w.over}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {stats ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-light rounded-[6px] overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-[#0f1a2b] text-white">
              <h3 className="text-[14px] font-bold">Phase-by-Phase Scoring</h3>
            </div>
            <div className="overflow-x-auto scroll-slim">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
                    <th className="py-2.5 px-4 sm:px-5">Phase</th>
                    <th className="py-2.5 px-3 text-right">{match.teamA.shortName}</th>
                    <th className="py-2.5 px-4 sm:px-5 text-right">{match.teamB.shortName}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f6] text-[13px]">
                  {stats.phases.map((p) => (
                    <tr key={p.phase} className="hover:bg-[#f8fafc] ui-transition">
                      <td className="py-3.5 px-4 sm:px-5">
                        <div className="font-bold text-[#0f1722]">{p.phase}</div>
                        <div className="text-[11px] font-mono text-[#64748b]">
                          Overs {p.oversRange}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono num-tabular font-bold text-[#0f8a4f]">
                          {p.teamARuns}/{p.teamAWickets}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748b]">
                          RR {p.teamARR.toFixed(2)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 sm:px-5 text-right">
                        <div className="font-mono num-tabular font-bold text-[#0f1722]">
                          {p.teamBRuns}/{p.teamBWickets}
                        </div>
                        <div className="text-[11px] font-mono text-[#64748b]">
                          RR {p.teamBRR.toFixed(2)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-6">
            <div className="glass-light rounded-[6px] p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-[14px] font-bold text-[#0f1722]">Ball Outcome Profile</h3>
                <p className="text-[12px] text-[#64748b]">
                  Distribution of dots, rotation, fours, and sixes
                </p>
              </div>
              {[
                { name: match.teamA.name, data: stats.scoringBreakdown.teamA, total: teamASum },
                { name: match.teamB.name, data: stats.scoringBreakdown.teamB, total: teamBSum },
              ]
                .filter((r) => r.total > 0)
                .map((row) => (
                  <div key={row.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#0f1722]">{row.name}</span>
                      <span className="font-mono text-[11px] text-[#64748b] num-tabular">
                        {row.data.fours}×4 · {row.data.sixes}×6 · {row.data.dots} dots
                      </span>
                    </div>
                    <div className="h-3 w-full bg-[#eef2f6] rounded-[2px] overflow-hidden flex">
                      <div className="h-full bg-[#94a3b8]" style={{ width: pct(row.data.dots, row.total) }} />
                      <div className="h-full bg-[#475569]" style={{ width: pct(row.data.singlesDoubles, row.total) }} />
                      <div className="h-full bg-[#0f8a4f]" style={{ width: pct(row.data.fours, row.total) }} />
                      <div className="h-full bg-[#b87508]" style={{ width: pct(row.data.sixes, row.total) }} />
                    </div>
                  </div>
                ))}
            </div>

            <div className="glass-light rounded-[6px] p-4 sm:p-5 space-y-4">
              <h3 className="text-[14px] font-bold text-[#0f1722]">Head-to-Head &amp; Pitch Report</h3>
              <div className="grid grid-cols-3 gap-4 border-b border-[#eef2f6] pb-4">
                <div>
                  <div className="text-[11px] font-medium text-[#64748b]">{match.teamA.shortName} wins</div>
                  <div className="mt-0.5 font-display font-bold text-[28px] leading-none text-[#0f8a4f] num-tabular">
                    {stats.headToHead.teamAWins}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#64748b]">{match.teamB.shortName} wins</div>
                  <div className="mt-0.5 font-display font-bold text-[28px] leading-none text-[#0f1722] num-tabular">
                    {stats.headToHead.teamBWins}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[#64748b]">NR / Tie</div>
                  <div className="mt-0.5 font-display font-bold text-[28px] leading-none text-[#64748b] num-tabular">
                    {stats.headToHead.tiesNoResult}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5 text-[13px] text-[#475569]">
                <p>
                  <span className="text-[#0f1722] font-semibold">Surface: </span>
                  {stats.pitchReport.surface}
                </p>
                <p>
                  <span className="text-[#0f1722] font-semibold">Par score: </span>
                  {stats.pitchReport.parScore} · {stats.pitchReport.paceVsSpin}
                </p>
                <p>
                  <span className="text-[#0f1722] font-semibold">Dew: </span>
                  {stats.pitchReport.dewFactor}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-[6px] bg-[#f8fafc] border border-[#e2e8f0] flex items-start gap-2.5 text-[12.5px] text-[#475569]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0f8a4f]" />
          <span>
            Detailed phase splits, Powerplay breakdowns, fall-of-wickets timeline, and head-to-head pitch reports are unavailable for this match. Only verified provider statistics are shown above.
          </span>
        </div>
      )}
    </div>
  );
}
