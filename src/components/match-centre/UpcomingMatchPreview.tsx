import { CalendarDays, Clock, Info, MapPin, Shield, Users } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';
import { formatStartTimeIST } from '../../utils/timeDisplay';
import { TeamBadge } from '../common/TeamBadge';

interface UpcomingMatchPreviewProps {
  match: MatchRecord;
}

/**
 * Deterministic, transparent pre-match probability estimate based ONLY on
 * stored team ranking seed positions. Returns null ("Insufficient data")
 * whenever either team lacks ranking metadata — never invents random odds.
 */
function calculateRankingEstimate(match: MatchRecord): {
  teamAPct: number;
  teamBPct: number;
  factors: string[];
} | null {
  const rankA = match.teamA.ranking;
  const rankB = match.teamB.ranking;
  if (typeof rankA !== 'number' || typeof rankB !== 'number') {
    return null;
  }
  const rawA = 50 + (rankB - rankA) * 4;
  const teamAPct = Math.max(25, Math.min(75, Math.round(rawA)));
  const teamBPct = 100 - teamAPct;

  const factors: string[] = [
    `Stored team ranking comparison: ${match.teamA.name} (#${rankA}) vs ${match.teamB.name} (#${rankB}).`,
    `Format context: ${match.format} fixture hosted at ${match.venue}, ${match.city}.`,
    'Squad injuries, toss outcome, and live pitch conditions are not yet factored in.',
  ];
  return { teamAPct, teamBPct, factors };
}

export function UpcomingMatchPreview({ match }: UpcomingMatchPreviewProps) {
  const estimate = calculateRankingEstimate(match);
  const istTime = formatStartTimeIST(match.startTimeLocal);

  return (
    <div className="space-y-6">
      {/* Match Schedule & Venue Details */}
      <div className="glass-light rounded-[6px] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold">Upcoming Match Information</h2>
          <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded-[3px] bg-[#2a200b] border border-[#5d4514] text-[#f4b942]">
            {match.status}
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-[13px]">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <CalendarDays className="w-3.5 h-3.5 text-[#0f8a4f]" />
              Date
            </div>
            <div className="font-semibold text-[#0f1722]">{match.dateLabel}</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <Clock className="w-3.5 h-3.5 text-[#b87508]" />
              Start Time (IST)
            </div>
            <div className="font-semibold text-[#0f1722]">{istTime}</div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <MapPin className="w-3.5 h-3.5 text-[#0f8a4f]" />
              Venue & City
            </div>
            <div className="font-semibold text-[#0f1722]">
              {match.venue}, {match.city}
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#64748b]">
              <Shield className="w-3.5 h-3.5 text-[#475569]" />
              Tournament / Format
            </div>
            <div className="font-semibold text-[#0f1722]">
              {match.format} · {match.series}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Team Squads & Playing XI Section (never invents players) */}
      <div className="glass-light rounded-[6px] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#0f1a2b] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#2dd483]" />
            <h2 className="text-[15px] font-bold">Team Squads & Playing XI</h2>
          </div>
          <span className="text-[11.5px] text-[#9cb0c9]">
            Confirmed Playing XI listed separately once announced
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {[match.teamA, match.teamB].map((team) => {
            const confirmedXi = team.playingXi ?? [];
            const announcedSquad =
              team.squad && team.squad.length > 0
                ? team.squad
                : team.captain
                  ? [{ name: team.captain, role: 'Captain' }]
                  : [];
            const hasFullSquad = Boolean(team.squad && team.squad.length > 0);
            return (
              <div
                key={team.id}
                className="rounded-[6px] border border-[#e2e8f0] bg-white overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <TeamBadge team={team} size="sm" />
                    <div>
                      <h3 className="text-[14.5px] font-bold text-[#0f1722] leading-tight">
                        {team.name}
                      </h3>
                      <span className="text-[11px] text-[#64748b]">
                        {typeof team.ranking === 'number'
                          ? `Team Seed Rank #${team.ranking}`
                          : 'Team ranking not available'}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#64748b] px-2 py-0.5 rounded-[3px] bg-white border border-[#e2e8f0]">
                    {confirmedXi.length > 0
                      ? `XI: ${confirmedXi.length}`
                      : hasFullSquad
                        ? `Squad: ${announcedSquad.length}`
                        : announcedSquad.length > 0
                          ? `Squad: ${announcedSquad.length} listed`
                          : 'Unavailable'}
                  </span>
                </div>

                <div className="p-4 space-y-3 text-[13px]">
                  {confirmedXi.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#0c7542] mb-1.5">
                        Confirmed Playing XI
                      </div>
                      <ul className="space-y-1.5">
                        {confirmedXi.map((p) => (
                          <li
                            key={p.name}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0]"
                          >
                            <span className="font-semibold text-[#0f1722]">{p.name}</span>
                            {p.role && (
                              <span className="text-[11px] font-medium text-[#64748b]">
                                {p.role}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className={confirmedXi.length > 0 ? 'pt-2.5 border-t border-[#eef2f6]' : ''}>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#64748b] mb-1.5">
                      {confirmedXi.length > 0 ? 'Additional Squad Members' : 'Announced Squad'}
                    </div>
                    {announcedSquad.length > 0 ? (
                      <ul className="space-y-1.5">
                        {announcedSquad.map((p) => (
                          <li
                            key={p.name}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0]"
                          >
                            <span className="font-semibold text-[#0f1722]">{p.name}</span>
                            {p.role && (
                              <span className="px-2 py-0.5 rounded-[3px] bg-[#e8f6ef] text-[#0c7542] text-[11px] font-semibold">
                                {p.role}
                              </span>
                            )}
                          </li>
                        ))}
                        {!hasFullSquad && (
                          <li className="text-[12px] text-[#64748b] italic pt-1">
                            Remaining squad information unavailable.
                          </li>
                        )}
                      </ul>
                    ) : (
                      <p className="text-[#64748b] italic text-[12.5px]">
                        Squad information unavailable
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Estimated Win Probability (strictly derived from stored rankings, else "Insufficient data") */}
      <div className="glass-light rounded-[6px] p-5 space-y-4 border-t-[3px] border-t-[#0f8a4f]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-bold text-[#0f1722]">
              Estimated Win Probability
            </h3>
            <p className="text-[12px] text-[#64748b]">
              Estimate only — not an official prediction or guaranteed outcome.
            </p>
          </div>
          <span className="text-[11px] font-mono text-[#64748b]">
            Updated: {match.dateLabel}
          </span>
        </div>

        {estimate ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[13px] font-semibold">
              <span className="text-[#0c7542]">
                {match.teamA.name} · {estimate.teamAPct}% (est.)
              </span>
              <span className="text-[#334155]">
                {match.teamB.name} · {estimate.teamBPct}% (est.)
              </span>
            </div>
            <div className="h-3 w-full bg-[#e2e8f0] rounded-[3px] overflow-hidden flex">
              <div
                className="h-full bg-[#0f8a4f] transition-all duration-300"
                style={{ width: `${estimate.teamAPct}%` }}
              />
              <div
                className="h-full bg-[#64748b] transition-all duration-300"
                style={{ width: `${estimate.teamBPct}%` }}
              />
            </div>
            <ul className="space-y-1 text-[12.5px] text-[#475569] list-disc pl-5 pt-1">
              {estimate.factors.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="p-4 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2.5 text-[13px] text-[#475569]">
            <Info className="w-4 h-4 shrink-0 text-[#64748b]" />
            <span>
              <strong>Insufficient data</strong> — Pre-match win probability requires stored team rankings or historical head-to-head statistics for both teams.
            </span>
          </div>
        )}
      </div>

      {/* Head-to-Head & Pitch Note */}
      <div className="glass-light rounded-[6px] p-5 flex items-start gap-3 text-[13px] text-[#475569]">
        <Users className="w-4 h-4 shrink-0 mt-0.5 text-[#0f8a4f]" />
        <div>
          <strong className="text-[#0f1722]">Head-to-Head & Pitch Analysis: </strong>
          {match.stats?.pitchReport ? (
            <span>
              {match.stats.pitchReport.surface} (Par: {match.stats.pitchReport.parScore}).
            </span>
          ) : (
            <span className="italic text-[#64748b]">
              Not available yet — official pitch report and confirmed Playing XIs appear closer to toss time.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
