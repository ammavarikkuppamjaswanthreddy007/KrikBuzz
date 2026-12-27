import { useState } from 'react';
import { AlertCircle, Award, Loader2, Sparkles } from 'lucide-react';
import {
  aiService,
  type AiBallCommentaryResult,
  type AiSituationCommentaryResult,
} from '../../services/aiService';
import type { MatchRecord } from '../../types/cricket';
import { BallChip } from '../common/BallChip';

type CommFilter = 'ALL' | 'WICKETS' | 'BOUNDARIES' | 'MILESTONES';

interface CommentaryViewProps {
  match: MatchRecord;
  compact?: boolean;
}

export function CommentaryView({ match, compact = false }: CommentaryViewProps) {
  const items = match.commentary ?? [];
  const [filter, setFilter] = useState<CommFilter>('ALL');

  // Asynchronous AI commentary cache kept completely separate from official feed
  const [aiNotes, setAiNotes] = useState<Record<string, AiBallCommentaryResult>>({});
  const [loadingBallIds, setLoadingBallIds] = useState<Record<string, boolean>>({});
  const [ballErrors, setBallErrors] = useState<Record<string, string>>({});
  const [situationNote, setSituationNote] = useState<AiSituationCommentaryResult | null>(null);
  const [situationLoading, setSituationLoading] = useState(false);
  const [situationError, setSituationError] = useState<string | null>(null);

  async function requestSituationAi() {
    if (situationLoading) return;
    setSituationLoading(true);
    setSituationError(null);
    try {
      const res = await aiService.generateSituationCommentary(match.id);
      setSituationNote(res);
    } catch (err) {
      setSituationError(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI Commentary right now.'
      );
    } finally {
      setSituationLoading(false);
    }
  }

  async function requestAiLine(ballId: string) {
    if (loadingBallIds[ballId]) return;
    setBallErrors((prev) => {
      const next = { ...prev };
      delete next[ballId];
      return next;
    });
    setLoadingBallIds((prev) => ({ ...prev, [ballId]: true }));

    try {
      const result = await aiService.generateBallCommentary({
        matchId: match.id,
        ballId,
      });
      setAiNotes((prev) => ({ ...prev, [ballId]: result }));
    } catch (err) {
      setBallErrors((prev) => ({
        ...prev,
        [ballId]:
          err instanceof Error
            ? err.message
            : 'Unable to generate AI commentary right now.',
      }));
    } finally {
      setLoadingBallIds((prev) => ({ ...prev, [ballId]: false }));
    }
  }

  const filtered = items.filter((item) => {
    if (filter === 'WICKETS') return item.isWicket;
    if (filter === 'BOUNDARIES') return item.isBoundary;
    if (filter === 'MILESTONES') return Boolean(item.isMilestone);
    return true;
  });

  const displayList = compact ? filtered.slice(0, 6) : filtered;

  if (items.length === 0) {
    const isReal = match.dataSource === 'SPORTSCORE_LIVE';
    return (
      <div className="space-y-4">
        <div className="glass-light rounded-[6px] p-6 sm:p-7 text-center space-y-2.5">
          <p className="text-[14px] font-bold text-[#0f1722]">
            {isReal
              ? 'Ball-by-ball commentary is unavailable for this fixture'
              : 'Ball-by-ball commentary will appear once this match is underway.'}
          </p>
          {isReal && (
            <p className="text-[12.5px] text-[#64748b] max-w-lg mx-auto">
              SportScore supplies live scorecards and score updates without delivery-by-delivery commentary. Generate an AI Commentary summary grounded strictly in the current match state below.
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              disabled={situationLoading}
              onClick={() => void requestSituationAi()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#0f1a2b] hover:bg-[#192b46] disabled:opacity-60 text-white text-[12.5px] font-semibold ui-transition"
            >
              {situationLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2dd483]" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#2dd483]" />
              )}
              {situationLoading
                ? 'Generating AI Commentary...'
                : situationNote
                  ? 'Refresh AI Commentary'
                  : 'Generate AI Commentary'}
            </button>
          </div>

          {situationError && (
            <p className="inline-flex items-center gap-1.5 text-[12px] text-[#991b1b] pt-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {situationError}
            </p>
          )}
        </div>

        {situationNote && (
          <div className="glass-light rounded-[6px] border-l-[3px] border-l-[#0f8a4f] p-4 sm:p-5 space-y-2 kbz-tab-enter">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1 font-semibold uppercase text-[#0c7542]">
                <Sparkles className="w-3.5 h-3.5" />
                AI Commentary ({situationNote.model})
              </span>
              <span className="text-[#64748b]">
                {new Date(situationNote.groundedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                  timeZone: 'Asia/Kolkata',
                })}{' '}
                IST
              </span>
            </div>
            <h4 className="text-[14.5px] font-bold text-[#0f1722]">{situationNote.headline}</h4>
            <p className="text-[13px] leading-relaxed text-[#334155]">
              {situationNote.commentary}
            </p>
            <p className="text-[11px] text-[#64748b] italic">{situationNote.disclaimer}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="glass-light rounded-[6px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 bg-white/60 border-b border-[#e2e8f0]/80 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold text-[#0f1722]">
            {match.status === 'LIVE' ? 'Live Ball-by-Ball Commentary' : 'Ball-by-Ball Commentary'}
          </h3>
          <p className="text-[12px] text-[#64748b]">
            Stored / simulated delivery commentary · optional Gemini AI commentary shown separately below each ball
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'WICKETS', label: 'Wickets' },
              { id: 'BOUNDARIES', label: '4s & 6s' },
              { id: 'MILESTONES', label: 'Milestones' },
            ] as { id: CommFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 rounded-[3px] border font-medium ui-transition ${
                filter === f.id
                  ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542] font-semibold'
                  : 'bg-white/80 border-[#e2e8f0] text-[#475569] hover:text-[#0f1722] hover:border-[#cbd5e1]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {displayList.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-[#64748b]">
          No deliveries match this filter in the current demo commentary feed.
        </div>
      ) : (
        <div className="divide-y divide-[#e2e8f0]/70">
          {displayList.map((item) => {
            const aiNote = aiNotes[item.id];
            const isLoadingAi = Boolean(loadingBallIds[item.id]);
            const aiErr = ballErrors[item.id];

            return (
              <article
                key={item.id}
                className={`px-4 sm:px-5 py-4 flex items-start gap-4 cricket-comm-enter ${
                  item.isWicket
                    ? 'bg-[#fef6e7]/65 border-l-[3px] border-l-[#b87508]'
                    : item.isBoundary
                      ? 'bg-[#e8f6ef]/40 border-l-[3px] border-l-[#0f8a4f]'
                      : item.isMilestone
                        ? 'bg-[#f8fafc]/80 border-l-[3px] border-l-[#475569]'
                        : 'hover:bg-white/70'
                } ui-transition`}
              >
                <div className="flex flex-col items-center gap-1.5 shrink-0 w-10 pt-0.5">
                  <span className="font-mono num-tabular text-[12px] font-bold text-[#334155]">
                    {item.over}
                  </span>
                  <BallChip outcome={item.outcome} size="sm" />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-[12px] font-medium text-[#64748b]">
                          {item.bowler} to {item.batter}
                        </span>
                        {item.isMilestone && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-[2px] bg-[#fef6e7] border border-[#f2d49b] text-[10px] font-mono font-semibold uppercase text-[#9b6206]">
                            <Award className="w-3 h-3" />
                            Milestone
                          </span>
                        )}
                        {item.winProbShift && (
                          <span
                            className={`px-1.5 py-[1px] rounded-[2px] font-mono text-[10px] font-semibold ${
                              item.winProbShift.startsWith('IND')
                                ? 'bg-[#e8f6ef] text-[#0c7542]'
                                : 'bg-[#fef6e7] text-[#9b6206]'
                            }`}
                          >
                            {item.winProbShift}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-[#94a3b8]">
                        {item.timestamp}
                      </span>
                    </div>

                    <h4 className="text-[14px] font-bold text-[#0f1722]">{item.headline}</h4>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#475569]">
                      {item.description}
                    </p>
                  </div>

                  {/* Separate async Gemini AI Commentary block */}
                  {aiNote ? (
                    <div className="p-2.5 rounded-[4px] bg-[#e8f6ef]/70 border border-[#b6e3cb] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono font-semibold uppercase text-[#0c7542]">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          AI Commentary ({aiNote.model})
                        </span>
                        <span className="text-[#475569] normal-case font-normal">
                          Separate from official feed
                        </span>
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[#0f1722] italic">
                        {aiNote.aiCommentary}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={isLoadingAi}
                        onClick={() => void requestAiLine(item.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-white/85 hover:bg-[#e8f6ef] border border-[#dce3ec] hover:border-[#b6e3cb] text-[11px] font-medium text-[#334155] hover:text-[#0c7542] disabled:opacity-60 ui-transition"
                      >
                        {isLoadingAi ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#0f8a4f]" />
                        ) : (
                          <Sparkles className="w-3 h-3 text-[#0f8a4f]" />
                        )}
                        {isLoadingAi ? 'Generating with Gemini...' : 'Generate AI commentary'}
                      </button>

                      {aiErr && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#991b1b]">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {aiErr}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
