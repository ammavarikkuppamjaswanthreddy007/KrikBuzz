import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useMatches } from '../../hooks/useMatches';
import type { MatchRecord } from '../../types/cricket';

function formatTickerScore(match: MatchRecord, teamId: string): string {
  const inn = match.innings.find((i) => i.battingTeamId === teamId);
  if (!inn) return '—';
  if (inn.runs === 0 && inn.overs === '0.0') return 'Yet to bat';
  return `${inn.runs}/${inn.wickets} (${inn.overs})`;
}

export function LiveTicker() {
  const { matches, source } = useMatches();

  return (
    <div className="bg-[#0a121d] border-b border-[#1d2d44]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 flex items-stretch">
        <div
          className="hidden sm:flex items-center gap-2 pr-4 py-2 border-r border-[#1d2d44] shrink-0"
          title={
            source === 'API'
              ? 'Fetched from Krikbuzz Live API (DEMO dataset)'
              : 'Showing local DEMO fallback fixtures'
          }
        >
          <span
            className={`w-1.5 h-1.5 rounded-full animate-live-dot ${
              source === 'API' ? 'bg-[#2dd483]' : 'bg-[#f4b942]'
            }`}
          />
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#b4c4d8]">
            Live Strip
          </span>
        </div>

        <div className="relative flex-1 min-w-0">
          <div className="flex items-stretch overflow-x-auto no-scrollbar divide-x divide-[#18273c] pr-10">
            {matches.map((match) => {
              const isLive = match.status === 'LIVE';
              return (
                <Link
                  key={match.id}
                  to={`/matches/${match.id}`}
                  className="group flex flex-col justify-center gap-[3px] px-3.5 py-2 shrink-0 min-w-[196px] hover:bg-[#122036] ui-transition"
                >
                  <div className="flex items-center justify-between gap-3 text-[10px]">
                    <span className="font-mono uppercase tracking-[0.04em] text-[#8399b4] truncate">
                      {match.format} · {match.matchNumber.replace(' · Day 3', '')}
                    </span>
                    {isLive ? (
                      <span className="font-bold tracking-[0.08em] text-[#2dd483]">
                        LIVE
                      </span>
                    ) : match.status === 'UPCOMING' ? (
                      <span className="font-semibold tracking-[0.06em] text-[#f4b942]">
                        {match.dateLabel.replace(' 2026', '')}
                      </span>
                    ) : (
                      <span className="tracking-[0.06em] text-[#8399b4]">FINAL</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 text-[12px] leading-tight">
                    <span className="font-semibold text-white">
                      {match.teamA.shortName}
                    </span>
                    <span className="font-mono num-tabular text-[11px] text-[#f2f4f7]">
                      {formatTickerScore(match, match.teamA.id)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-[12px] leading-tight">
                    <span className="font-medium text-[#a4b6cc]">
                      {match.teamB.shortName}
                    </span>
                    <span className="font-mono num-tabular text-[11px] text-[#c3d0e0]">
                      {formatTickerScore(match, match.teamB.id)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#0a121d] to-transparent"
            aria-hidden="true"
          />
        </div>

        <Link
          to="/live"
          className="hidden md:inline-flex items-center gap-0.5 pl-3 py-2 border-l border-[#1d2d44] text-[12px] font-medium text-[#b4c4d8] hover:text-[#2dd483] ui-transition shrink-0"
        >
          Scores
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
