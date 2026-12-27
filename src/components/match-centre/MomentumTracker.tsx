import { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';

interface MomentumPoint {
  range: string;
  overEnd: number;
  teamARate: number;
  teamBRate: number;
  swing: number; // Positive favors teamA, negative favors teamB
  wicketA: boolean;
  wicketB: boolean;
}

/**
 * Momentum Tracker — derives phase-by-phase momentum swings directly from
 * `match.stats.runCurve` (run-rate differential minus wicket penalties).
 */
export function MomentumTracker({ match }: { match: MatchRecord }) {
  const points = useMemo<MomentumPoint[]>(() => {
    const curve = match.stats?.runCurve ?? [];
    if (curve.length < 2) return [];

    const out: MomentumPoint[] = [];
    for (let i = 1; i < curve.length; i++) {
      const prev = curve[i - 1];
      const curr = curve[i];
      const dOvers = Math.max(curr.over - prev.over, 1);

      if (typeof curr.teamARuns !== 'number' || typeof prev.teamARuns !== 'number') {
        continue;
      }

      const rateA = (curr.teamARuns - prev.teamARuns) / dOvers;
      const hasTeamB =
        typeof curr.teamBRuns === 'number' && typeof prev.teamBRuns === 'number';
      const rateB = hasTeamB
        ? ((curr.teamBRuns ?? 0) - (prev.teamBRuns ?? 0)) / dOvers
        : match.format === 'T20I' || match.format === 'T20'
          ? 8.0
          : match.format === 'ODI'
            ? 5.6
            : 3.2;

      // Apply transparent deterministic wicket impact to momentum swing
      const wicketPenaltyA = curr.teamAWicket ? -1.4 : 0;
      const wicketBoostB = curr.teamBWicket ? 1.4 : 0;
      const rawSwing = rateA - rateB + wicketPenaltyA + wicketBoostB;
      const swing = Math.max(-5, Math.min(5, Number(rawSwing.toFixed(2))));

      out.push({
        range: `${prev.over}–${curr.over}`,
        overEnd: curr.over,
        teamARate: Number(rateA.toFixed(2)),
        teamBRate: Number(rateB.toFixed(2)),
        swing,
        wicketA: Boolean(curr.teamAWicket),
        wicketB: Boolean(curr.teamBWicket),
      });
    }
    return out;
  }, [match]);

  if (points.length === 0) {
    return (
      <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-6 text-center text-[13px] text-[#64748b]">
        Momentum Tracker requires cumulative innings data from an active or completed match.
      </div>
    );
  }

  const maxAbs = Math.max(...points.map((p) => Math.abs(p.swing)), 2);
  const peakA = points.reduce((best, p) => (p.swing > best.swing ? p : best), points[0]);
  const peakB = points.reduce((best, p) => (p.swing < best.swing ? p : best), points[0]);
  const latest = points[points.length - 1];

  const width = 620;
  const height = 190;
  const midY = 92;
  const padX = 28;
  const maxBarH = 62;
  const slotW = (width - padX * 2) / points.length;
  const barW = Math.min(34, Math.max(12, slotW * 0.62));

  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#2dd483]" />
          <div>
            <h3 className="text-[14px] font-bold leading-none">Momentum Tracker</h3>
            <p className="mt-1 text-[11px] text-[#9cb0c9]">
              Over-block run-rate differential adjusted for wickets (DEMO match curve)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#2dd483]">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#1fb86c]" />
            {match.teamA.shortName}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#f4b942]">
            <span className="w-2.5 h-2.5 rounded-[1px] bg-[#e3a21a]" />
            {match.teamB.shortName}
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto min-w-[360px]"
            role="img"
            aria-label={`Momentum tracker comparing ${match.teamA.name} and ${match.teamB.name}`}
          >
            {/* Zero baseline */}
            <line
              x1={padX}
              y1={midY}
              x2={width - padX}
              y2={midY}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <text
              x={padX - 6}
              y={midY - maxBarH + 4}
              textAnchor="end"
              className="fill-[#0f8a4f] text-[9px] font-bold"
              style={{ fontFamily: 'JetBrains Mono, monospace' }}
            >
              {match.teamA.shortName}
            </text>
            <text
              x={padX - 6}
              y={midY + maxBarH}
              textAnchor="end"
              className="fill-[#b87508] text-[9px] font-bold"
              style={{ fontFamily: 'JetBrains Mono, monospace' }}
            >
              {match.teamB.shortName}
            </text>

            {points.map((p, idx) => {
              const cx = padX + idx * slotW + slotW / 2;
              const barH = Math.max(4, (Math.abs(p.swing) / maxAbs) * maxBarH);
              const isA = p.swing >= 0;
              const y = isA ? midY - barH : midY;
              return (
                <g key={p.range}>
                  <title>
                    Overs {p.range}: {match.teamA.shortName} {p.teamARate} RPO vs {match.teamB.shortName} {p.teamBRate} RPO (swing {p.swing > 0 ? `+${p.swing}` : p.swing})
                  </title>
                  <rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="2"
                    fill={isA ? '#0f8a4f' : '#c9820e'}
                    opacity="0.92"
                  />
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-[#64748b] text-[9px]"
                    style={{ fontFamily: 'JetBrains Mono, monospace' }}
                  >
                    {p.range}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#eef2f6] text-[12px]">
          <div className="p-3 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
            <div className="text-[10px] font-mono uppercase text-[#64748b]">
              Peak {match.teamA.shortName} Surge
            </div>
            <div className="mt-0.5 font-mono font-bold text-[#0f8a4f]">
              Ov {peakA.range} ({peakA.swing > 0 ? `+${peakA.swing}` : peakA.swing})
            </div>
          </div>
          <div className="p-3 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
            <div className="text-[10px] font-mono uppercase text-[#64748b]">
              Peak {match.teamB.shortName} Surge
            </div>
            <div className="mt-0.5 font-mono font-bold text-[#b87508]">
              Ov {peakB.range} ({peakB.swing})
            </div>
          </div>
          <div className="p-3 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
            <div className="text-[10px] font-mono uppercase text-[#64748b]">
              Latest Block Edge
            </div>
            <div
              className={`mt-0.5 font-mono font-bold ${
                latest.swing >= 0 ? 'text-[#0f8a4f]' : 'text-[#b87508]'
              }`}
            >
              {latest.swing >= 0 ? match.teamA.shortName : match.teamB.shortName} (Ov {latest.range})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
