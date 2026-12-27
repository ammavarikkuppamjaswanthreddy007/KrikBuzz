import { Link } from 'react-router-dom';
import { ChevronRight, MapPin } from 'lucide-react';
import type { MatchRecord } from '../../types/cricket';
import { formatStartTimeIST } from '../../utils/timeDisplay';
import { FormatTag, StatusBadge } from '../common/StatusBadge';
import { TeamBadge } from '../common/TeamBadge';

interface MatchCardProps {
  match: MatchRecord;
}

export function MatchCard({ match }: MatchCardProps) {
  const teamAInnings = match.innings.find((i) => i.battingTeamId === match.teamA.id);
  const teamBInnings = match.innings.find((i) => i.battingTeamId === match.teamB.id);
  const isLive = match.status === 'LIVE';

  const targetRoute = `/matches/${match.id}`;

  return (
    <Link
      to={targetRoute}
      className={`group flex flex-col justify-between glass-light glass-light-hover border-t-[3px] ${
        isLive ? 'border-t-[#0f8a4f]' : match.status === 'UPCOMING' ? 'border-t-[#b87508]' : 'border-t-[#94a3b8]'
      } rounded-[6px] p-4 sm:p-5 ui-transition`}
    >
      <div>
        {/* Meta row */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 text-[#64748b]">
            <FormatTag format={match.format} />
            <span className="truncate font-medium">{match.matchNumber}</span>
          </div>
          <StatusBadge status={match.status} />
        </div>

        <p className="mt-2 text-[11px] text-[#64748b] truncate">{match.series}</p>

        {/* Teams & Scores */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge team={match.teamA} size="sm" />
              <span className="text-[14px] font-bold text-[#0f1722] truncate">
                {match.teamA.name}
              </span>
            </div>
            <div className="text-right shrink-0">
              {teamAInnings ? (
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display font-bold text-[22px] leading-none text-[#0f1722] num-tabular">
                    {teamAInnings.runs === 0 && teamAInnings.overs === '0.0'
                      ? '—'
                      : `${teamAInnings.runs}/${teamAInnings.wickets}`}
                  </span>
                  {!(teamAInnings.runs === 0 && teamAInnings.overs === '0.0') && (
                    <span className="font-mono text-[11px] text-[#64748b] num-tabular">
                      ({teamAInnings.overs})
                    </span>
                  )}
                </div>
              ) : (
                <span className="font-mono text-[11px] font-medium text-[#475569]">
                  {formatStartTimeIST(match.startTimeLocal).split(' (')[0]}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge team={match.teamB} size="sm" />
              <span className="text-[14px] font-semibold text-[#334155] truncate">
                {match.teamB.name}
              </span>
            </div>
            <div className="text-right shrink-0">
              {teamBInnings ? (
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display font-bold text-[21px] leading-none text-[#334155] num-tabular">
                    {teamBInnings.runs === 0 && teamBInnings.overs === '0.0'
                      ? 'Yet to bat'
                      : `${teamBInnings.runs}/${teamBInnings.wickets}`}
                  </span>
                  {!(teamBInnings.runs === 0 && teamBInnings.overs === '0.0') && (
                    <span className="font-mono text-[11px] text-[#64748b] num-tabular">
                      ({teamBInnings.overs})
                    </span>
                  )}
                </div>
              ) : (
                <span className="font-mono text-[11px] text-[#64748b]">
                  {match.dateLabel}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Status footer */}
      <div className="mt-4 pt-3 border-t border-[#eef2f6] space-y-1.5">
        <p
          className={`text-[12px] font-semibold truncate ${
            isLive
              ? 'text-[#0f8a4f]'
              : match.status === 'UPCOMING'
                ? 'text-[#b87508]'
                : 'text-[#334155]'
          }`}
        >
          {match.statusNote}
        </p>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748b]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 shrink-0" />
            {match.venue}, {match.city}
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-[#0f8a4f] shrink-0">
            {isLive ? 'Centre' : 'Details'}
            <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 ui-transition" />
          </span>
        </div>
      </div>
    </Link>
  );
}
