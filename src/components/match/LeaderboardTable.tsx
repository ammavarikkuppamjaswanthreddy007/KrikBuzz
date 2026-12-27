import { ArrowDown, ArrowUp, Flame, Minus } from 'lucide-react';
import type { LeaderboardEntry } from '../../types/cricket';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  compact?: boolean;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function LeaderboardTable({ entries, compact = false }: LeaderboardTableProps) {
  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="overflow-x-auto scroll-slim">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748b]">
              <th className="py-3 px-4 w-20">Rank</th>
              <th className="py-3 px-3">Player</th>
              {!compact && <th className="py-3 px-3 hidden sm:table-cell">Team</th>}
              <th className="py-3 px-3 text-right">Points</th>
              <th className="py-3 px-4 text-right">Accuracy</th>
              {!compact && <th className="py-3 px-3 text-right hidden md:table-cell">Record</th>}
              {!compact && <th className="py-3 px-4 text-right hidden sm:table-cell">Streak</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef2f6] text-[13px]">
            {entries.map((entry) => {
              const delta = entry.prevRank - entry.rank;
              const isLeader = entry.rank === 1;
              return (
                <tr
                  key={`${entry.timeframe}-${entry.handle}`}
                  className={`hover:bg-[#f8fafc] ui-transition ${
                    isLeader ? 'bg-[#fefcf6]' : ''
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-[3px] font-display font-bold text-[16px] leading-none num-tabular ${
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
                      {delta > 0 ? (
                        <span className="inline-flex items-center text-[10px] font-mono font-semibold text-[#0f8a4f]" title={`Up ${delta}`}>
                          <ArrowUp className="w-3 h-3" />
                        </span>
                      ) : delta < 0 ? (
                        <span className="inline-flex items-center text-[10px] font-mono font-semibold text-[#b87508]" title={`Down ${Math.abs(delta)}`}>
                          <ArrowDown className="w-3 h-3" />
                        </span>
                      ) : (
                        <Minus className="w-3 h-3 text-[#cbd5e1]" />
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center text-[11px] font-bold ${
                          entry.rank === 1
                            ? 'bg-[#0f1a2b] text-[#f4b942]'
                            : 'bg-[#e8f6ef] text-[#0c7542]'
                        }`}
                        aria-hidden="true"
                      >
                        {getInitials(entry.displayName)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0f1722] truncate">
                            {entry.displayName}
                          </span>
                          {entry.badge && !compact && (
                            <span className="hidden lg:inline-flex px-1.5 py-[1px] rounded-[2px] bg-[#e8f6ef] border border-[#b6e3cb] text-[10px] font-mono font-semibold text-[#0c7542]">
                              {entry.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-[#64748b]">
                          @{entry.handle}
                        </span>
                      </div>
                    </div>
                  </td>

                  {!compact && (
                    <td className="py-3 px-3 hidden sm:table-cell">
                      <span className="px-2 py-0.5 rounded-[2px] bg-[#f1f5f9] border border-[#e2e8f0] text-[10px] font-mono font-semibold text-[#334155]">
                        {entry.favoriteTeamCode}
                      </span>
                    </td>
                  )}

                  <td className="py-3 px-3 text-right font-mono num-tabular font-bold text-[#0f1722]">
                    {entry.points.toLocaleString()}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex flex-col items-end gap-1">
                      <span className="font-mono num-tabular text-[12px] font-semibold text-[#0f8a4f]">
                        {entry.accuracy.toFixed(1)}%
                      </span>
                      {!compact && (
                        <div className="w-16 h-1.5 bg-[#e2e8f0] rounded-[1px] overflow-hidden">
                          <div
                            className="h-full bg-[#0f8a4f]"
                            style={{ width: `${Math.min(100, entry.accuracy)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </td>

                  {!compact && (
                    <td className="py-3 px-3 text-right hidden md:table-cell font-mono num-tabular text-[12px] text-[#475569]">
                      {entry.predictionsWon}/{entry.predictionsTotal}
                    </td>
                  )}

                  {!compact && (
                    <td className="py-3 px-4 text-right hidden sm:table-cell">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#fef6e7] border border-[#f2d49b] font-mono num-tabular text-[11px] font-semibold text-[#9b6206]">
                        <Flame className="w-3 h-3" />
                        {entry.streak}W
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
