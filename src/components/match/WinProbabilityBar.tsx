import { TrendingUp } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';
import { getMatchWinProbability } from '../../utils/winProbability';

interface WinProbabilityBarProps {
  match: MatchRecord;
  variant?: 'card' | 'compact';
}

/**
 * Unified Match Winning Probability bar styled in the existing
 * Royal Black / electric-blue & Royal Platinum palette.
 * Reuses `getMatchWinProbability` so Homepage, Match Centre, and Predictions stay consistent.
 */
export function WinProbabilityBar({ match, variant = 'card' }: WinProbabilityBarProps) {
  const prob = getMatchWinProbability(match);

  if (variant === 'compact') {
    if (!prob) return null;
    const teamALeads = prob.teamAPct >= prob.teamBPct;
    return (
      <div className="glass-light rounded-[6px] p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-mono uppercase tracking-[0.06em] font-semibold text-[#64748b] truncate">
            {match.format} · {match.teamA.shortName} vs {match.teamB.shortName}
          </span>
          <span
            className="font-mono text-[10px] uppercase shrink-0 font-semibold"
            style={{ color: 'var(--rb-accent-2)' }}
          >
            {prob.source === 'result' || prob.teamAPct === 100 || prob.teamBPct === 100
              ? 'Final'
              : 'Est.'}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2 text-[12.5px] font-semibold">
          <span className={teamALeads ? 'text-[#168BFF]' : 'text-[#64748b]'}>
            {match.teamA.shortName}{' '}
            <span className="font-mono num-tabular font-bold">{prob.teamAPct}%</span>
          </span>
          {prob.drawPct > 0 && (
            <span
              className="font-mono num-tabular text-[11px] font-semibold"
              style={{ color: 'var(--rb-accent-2)' }}
            >
              Draw {prob.drawPct}%
            </span>
          )}
          <span className={!teamALeads ? 'text-[#168BFF]' : 'text-[#64748b]'}>
            <span className="font-mono num-tabular font-bold">{prob.teamBPct}%</span>{' '}
            {match.teamB.shortName}
          </span>
        </div>

        <div
          className="h-2 w-full rounded-full bg-[#1e293b]/40 overflow-hidden flex"
          role="img"
          aria-label={`Win probability: ${match.teamA.name} ${prob.teamAPct}%${
            prob.drawPct > 0 ? `, Draw ${prob.drawPct}%` : ''
          }, ${match.teamB.name} ${prob.teamBPct}%`}
        >
          <div
            className="h-full bg-gradient-to-r from-[#168BFF] to-[#4B7BFF] transition-all duration-500"
            style={{ width: `${prob.teamAPct}%` }}
          />
          {prob.drawPct > 0 && (
            <div
              className="h-full bg-[#83CFFF]/70 transition-all duration-500"
              style={{ width: `${prob.drawPct}%` }}
            />
          )}
          <div
            className="h-full bg-[#475569]/75 transition-all duration-500"
            style={{ width: `${prob.teamBPct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="glass-light rounded-[6px] overflow-hidden border-t-[3px] border-t-[#168BFF]">
      <div className="px-4 sm:px-5 py-3 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#83CFFF]" />
          <div>
            <h3 className="text-[14px] font-bold leading-none">Match Winning Probability</h3>
            <p className="mt-1 text-[11px] text-[#9cb0c9]">
              {prob
                ? `${prob.isEstimated ? 'Estimated' : 'Final'} outlook · ${prob.basis}`
                : 'Awaiting sufficient match score or ranking data'}
            </p>
          </div>
        </div>
        {prob && (
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] px-2 py-0.5 rounded-[3px] bg-[#168BFF]/18 border border-[#4B7BFF]/45 text-[#83CFFF]">
            {prob.source === 'result' || prob.teamAPct === 100 || prob.teamBPct === 100
              ? 'Final Result'
              : `${match.format} · Est.`}
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {prob ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-[14px] font-bold text-[#0f1722] truncate">
                  {match.teamA.name}
                </span>
                <span className="font-mono num-tabular text-[20px] font-bold text-[#168BFF]">
                  {prob.teamAPct}%
                </span>
              </div>

              {prob.drawPct > 0 && (
                <div className="flex items-baseline gap-1.5 text-[12px] font-semibold">
                  <span className="text-[#64748b] uppercase font-mono text-[10.5px]">Draw</span>
                  <span
                    className="font-mono num-tabular text-[15px] font-bold"
                    style={{ color: 'var(--rb-accent-2)' }}
                  >
                    {prob.drawPct}%
                  </span>
                </div>
              )}

              <div className="flex items-baseline gap-2 min-w-0 text-right">
                <span className="font-mono num-tabular text-[20px] font-bold text-[#64748b]">
                  {prob.teamBPct}%
                </span>
                <span className="text-[14px] font-bold text-[#0f1722] truncate">
                  {match.teamB.name}
                </span>
              </div>
            </div>

            <div
              className="h-3 w-full rounded-full bg-[#1e293b]/25 overflow-hidden flex shadow-inner"
              role="img"
              aria-label={`Winning probability comparison bar: ${match.teamA.name} ${prob.teamAPct}%${
                prob.drawPct > 0 ? `, Draw ${prob.drawPct}%` : ''
              }, ${match.teamB.name} ${prob.teamBPct}%`}
            >
              <div
                className="h-full bg-gradient-to-r from-[#087BFF] via-[#168BFF] to-[#4B7BFF] transition-all duration-500"
                style={{ width: `${prob.teamAPct}%` }}
              />
              {prob.drawPct > 0 && (
                <div
                  className="h-full bg-[#83CFFF]/80 transition-all duration-500"
                  style={{ width: `${prob.drawPct}%` }}
                />
              )}
              <div
                className="h-full bg-[#475569]/80 transition-all duration-500"
                style={{ width: `${prob.teamBPct}%` }}
              />
            </div>

            <p className="text-[11px] font-mono text-[#64748b]">
              {prob.isEstimated
                ? 'Calculated dynamically from available match data — not a guaranteed outcome.'
                : 'Based on the confirmed official match result.'}
            </p>
          </div>
        ) : (
          <p className="text-[12.5px] text-[#64748b]">
            Match winning probability is currently unavailable for this fixture because sufficient live score or ranking data is not yet available.
          </p>
        )}
      </div>
    </div>
  );
}
