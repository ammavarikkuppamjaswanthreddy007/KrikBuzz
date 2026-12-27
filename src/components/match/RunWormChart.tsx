import type { MatchRecord } from '../../types/cricket';

interface RunWormChartProps {
  match: MatchRecord;
}

/**
 * Clean light-surface SVG innings progression (worm) chart with
 * high-contrast series lines and amber wicket fall markers.
 */
export function RunWormChart({ match }: RunWormChartProps) {
  const curve = match.stats?.runCurve ?? [];
  if (curve.length < 2) return null;

  const width = 620;
  const height = 220;
  const padLeft = 38;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxOver = Math.max(...curve.map((p) => p.over), 10);
  const maxRunsRaw = Math.max(
    ...curve.map((p) => Math.max(p.teamARuns ?? 0, p.teamBRuns ?? 0)),
    50
  );
  const maxRuns = Math.ceil(maxRunsRaw / 50) * 50;

  const xOf = (over: number) => padLeft + (over / maxOver) * innerW;
  const yOf = (runs: number) => padTop + innerH - (runs / maxRuns) * innerH;

  const teamAPoints = curve.filter((p) => typeof p.teamARuns === 'number');
  const teamAPath = teamAPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xOf(p.over).toFixed(1)} ${yOf(p.teamARuns ?? 0).toFixed(1)}`
    )
    .join(' ');

  const teamBPoints = curve.filter((p) => typeof p.teamBRuns === 'number');
  const teamBPath = teamBPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xOf(p.over).toFixed(1)} ${yOf(p.teamBRuns ?? 0).toFixed(1)}`
    )
    .join(' ');

  const yTicks = [0, maxRuns * 0.25, maxRuns * 0.5, maxRuns * 0.75, maxRuns].map((v) =>
    Math.round(v)
  );
  const xTickStep = maxOver <= 20 ? 4 : maxOver <= 50 ? 10 : 20;
  const xTicks: number[] = [];
  for (let o = 0; o <= maxOver; o += xTickStep) xTicks.push(o);
  if (xTicks[xTicks.length - 1] !== maxOver) xTicks.push(maxOver);

  return (
    <div className="glass-light rounded-[6px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-[14px] font-bold text-[#0f1722]">Innings Progression</h3>
          <p className="text-[12px] text-[#64748b]">Cumulative runs across overs</p>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-medium text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-[2.5px] bg-[#0f8a4f]" />
            {match.teamA.shortName}
          </span>
          {teamBPoints.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-[2px] bg-[#64748b]" />
              {match.teamB.shortName}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#b87508]" />
            Wicket
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[340px]"
          role="img"
          aria-label={`Run progression chart for ${match.teamA.name} vs ${match.teamB.name}`}
        >
          {yTicks.map((tick) => {
            const y = yOf(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={tick === 0 ? undefined : '2 4'}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#64748b] text-[10px]"
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {xTicks.map((tick) => (
            <text
              key={tick}
              x={xOf(tick)}
              y={height - 8}
              textAnchor="middle"
              className="fill-[#64748b] text-[10px]"
              style={{ fontFamily: 'JetBrains Mono, monospace' }}
            >
              {tick}
            </text>
          ))}

          {teamBPath && (
            <path
              d={teamBPath}
              fill="none"
              stroke="#64748b"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
          )}

          <path d={teamAPath} fill="none" stroke="#0f8a4f" strokeWidth="2.5" />

          {teamBPoints
            .filter((p) => p.teamBWicket)
            .map((p) => (
              <circle
                key={`b-${p.over}`}
                cx={xOf(p.over)}
                cy={yOf(p.teamBRuns ?? 0)}
                r="3.2"
                fill="#ffffff"
                stroke="#b87508"
                strokeWidth="1.8"
              />
            ))}

          {teamAPoints
            .filter((p) => p.teamAWicket)
            .map((p) => (
              <circle
                key={`a-${p.over}`}
                cx={xOf(p.over)}
                cy={yOf(p.teamARuns ?? 0)}
                r="4"
                fill="#b87508"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            ))}

          {teamAPoints.length > 0 && (
            <circle
              cx={xOf(teamAPoints[teamAPoints.length - 1].over)}
              cy={yOf(teamAPoints[teamAPoints.length - 1].teamARuns ?? 0)}
              r="4.5"
              fill="#0f8a4f"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
