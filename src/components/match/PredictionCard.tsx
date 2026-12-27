import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import type { PredictionPoll } from '../../types/cricket';

interface PredictionCardProps {
  poll: PredictionPoll;
  selectedOptionId?: string | null;
  onVote: (pollId: string, optionId: string, matchId: string) => void;
  saving?: boolean;
  compact?: boolean;
}

export function PredictionCard({
  poll,
  selectedOptionId,
  onVote,
  saving = false,
  compact = false,
}: PredictionCardProps) {
  const effectiveSelected = selectedOptionId ?? poll.userSelectedOptionId ?? null;
  const hasVoted = Boolean(effectiveSelected);
  const totalVotes = poll.totalParticipants;

  return (
    <div
      className={`glass-light rounded-[6px] flex flex-col justify-between ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-semibold text-[#64748b] truncate">
            {poll.matchShortLabel}
          </span>
          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#fef6e7] border border-[#f2d49b] text-[10px] font-mono font-semibold text-[#9b6206] shrink-0">
            +{poll.pointsReward} pts
          </span>
        </div>

        <h3
          className={`font-semibold text-[#0f1722] leading-snug ${
            compact ? 'text-[14px]' : 'text-[15px]'
          }`}
        >
          {poll.question}
        </h3>

        <div className="mt-3.5 space-y-2">
          {poll.options.map((opt) => {
            const isSelected = effectiveSelected === opt.id;
            const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;

            return (
              <button
                key={opt.id}
                type="button"
                disabled={saving}
                onClick={() => onVote(poll.id, opt.id, poll.matchId)}
                className={`relative w-full text-left overflow-hidden rounded-[3px] border ui-transition disabled:opacity-70 ${
                  isSelected
                    ? 'border-[#0f8a4f] bg-[#e8f6ef]'
                    : 'border-[#dce3ec] bg-[#f8fafc] hover:border-[#94a3b8] hover:bg-[#f1f5f9]'
                } ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'}`}
              >
                <span
                  className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                    isSelected ? 'bg-[#0f8a4f]/15' : 'bg-[#cbd5e1]/45'
                  }`}
                  style={{ width: hasVoted ? `${pct}%` : '0%' }}
                  aria-hidden="true"
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {saving && isSelected ? (
                        <Loader2 className="w-3.5 h-3.5 text-[#0f8a4f] animate-spin shrink-0" />
                      ) : isSelected ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0f8a4f] shrink-0" />
                      ) : null}
                      <span
                        className={`font-semibold truncate text-[13px] ${
                          isSelected ? 'text-[#0a5c34]' : 'text-[#0f1722]'
                        }`}
                      >
                        {opt.label}
                      </span>
                    </div>
                    {opt.sublabel && !compact && (
                      <p className="mt-0.5 text-[11px] text-[#64748b] truncate">
                        {opt.sublabel}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    {hasVoted ? (
                      <span className="font-mono num-tabular text-[12px] font-bold text-[#0f1722]">
                        {pct}%
                      </span>
                    ) : (
                      <span className="font-mono num-tabular text-[11px] font-medium text-[#475569]">
                        {opt.oddsMultiplier}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3.5 pt-2.5 border-t border-[#eef2f6] flex items-center justify-between gap-2 text-[11px] text-[#64748b]">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3 h-3" />
          Locks {poll.closesIn}
        </span>
        <span className="num-tabular font-mono">
          {totalVotes.toLocaleString()} votes{hasVoted ? ' · saved' : ''}
        </span>
      </div>
    </div>
  );
}
