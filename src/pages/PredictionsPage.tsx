import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { CricketBallLoader } from '../components/common/PageLoader';
import { PlayerLink } from '../components/common/PlayerLink';
import { TeamBadge } from '../components/common/TeamBadge';
import { AiMatchAnalysisCard } from '../components/match-centre/AiMatchAnalysisCard';
import { useAuth } from '../contexts/AuthContext';
import { useMatches } from '../hooks/useMatches';
import {
  predictionService,
  type MatchPredictionBoard,
  type StructuredCategory,
  type StructuredPredictionSlot,
  type UserPredictionRecord,
} from '../services/predictionService';
import type { MatchRecord } from '../types/cricket';
import { getMatchWinProbability } from '../utils/winProbability';

const SECTION_LETTERS: Record<StructuredCategory, string> = {
  MATCH_WINNER: 'A',
  TOP_BATTER: 'B',
  TOP_BOWLER: 'C',
  FIRST_INNINGS_SCORE: 'D',
};

function StatusChip({ status }: { status: 'PENDING' | 'CORRECT' | 'INCORRECT' }) {
  if (status === 'CORRECT') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] text-[11px] font-semibold text-[#0c7542]">
        <CheckCircle2 className="w-3 h-3" />
        Correct
      </span>
    );
  }
  if (status === 'INCORRECT') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] text-[11px] font-semibold text-[#991b1b]">
        <XCircle className="w-3 h-3" />
        Incorrect
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#fef6e7] border border-[#f2d49b] text-[11px] font-semibold text-[#9b6206]">
      <Clock className="w-3 h-3" />
      Pending
    </span>
  );
}

export function PredictionsPage() {
  const { isAuthenticated, token } = useAuth();
  const { matches } = useMatches();
  const [selectedMatchId, setSelectedMatchId] = useState<string>('eng-vs-sa-2026');
  const [board, setBoard] = useState<MatchPredictionBoard | null>(null);
  const [myPredictions, setMyPredictions] = useState<UserPredictionRecord[]>([]);
  const [drafts, setDrafts] = useState<Partial<Record<StructuredCategory, string>>>({});
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [submittingCat, setSubmittingCat] = useState<StructuredCategory | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'auth';
    text: string;
  } | null>(null);

  const selectedMatch: MatchRecord | undefined =
    matches.find((m) => m.id === selectedMatchId) ?? matches[0];

  useEffect(() => {
    if (!selectedMatch?.id) return;
    let cancelled = false;
    setLoadingBoard(true);
    setDrafts({});
    setFeedback(null);
    predictionService
      .fetchMatchBoard(selectedMatch.id, token)
      .then((res) => {
        if (!cancelled) setBoard(res);
      })
      .catch(() => {
        if (!cancelled) setBoard(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingBoard(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMatch?.id, token]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setMyPredictions([]);
      return;
    }
    let cancelled = false;
    predictionService
      .fetchMine(token)
      .then((items) => {
        if (!cancelled) setMyPredictions(items);
      })
      .catch(() => {
        if (!cancelled) setMyPredictions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token]);

  async function handleSubmit(slot: StructuredPredictionSlot) {
    setFeedback(null);
    if (!isAuthenticated || !token) {
      setFeedback({
        type: 'auth',
        text: 'Please log in to submit your prediction.',
      });
      return;
    }
    const chosenId = drafts[slot.category];
    if (!chosenId || !selectedMatch) {
      setFeedback({
        type: 'error',
        text: `Please select an option for ${slot.title} first.`,
      });
      return;
    }
    setSubmittingCat(slot.category);
    try {
      const res = await predictionService.submit({
        matchId: selectedMatch.id,
        category: slot.category,
        selectedOptionId: chosenId,
        token,
      });
      setBoard(res.board);
      const mine = await predictionService.fetchMine(token);
      setMyPredictions(mine);
      setFeedback({
        type: 'success',
        text: `Saved your ${slot.title}! Points will be awarded automatically once the match result is confirmed.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit prediction.',
      });
    } finally {
      setSubmittingCat(null);
    }
  }

  // Shared win probability estimate (same source of truth as Homepage & Match Centre)
  const winProb = selectedMatch ? getMatchWinProbability(selectedMatch) : null;

  const supportedTopBatter = (() => {
    const batters = (selectedMatch?.scorecards ?? []).flatMap((sc) => sc.batters);
    if (batters.length === 0) return null;
    return [...batters].sort((a, b) => b.runs - a.runs)[0];
  })();

  const supportedTopBowler = (() => {
    const bowlers = (selectedMatch?.scorecards ?? []).flatMap((sc) => sc.bowlers);
    if (bowlers.length === 0) return null;
    return [...bowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0];
  })();

  const rules = board?.scoringRules ?? {
    MATCH_WINNER: 10,
    TOP_BATTER: 15,
    TOP_BOWLER: 15,
    FIRST_INNINGS_SCORE: 10,
  };

  return (
    <div>
      <section className="glass-subnav border-b border-[#e2e8f0]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Target className="w-6 h-6 text-[#0f8a4f]" />
                <h1 className="text-[32px] sm:text-[38px] font-bold uppercase tracking-[0.035em] text-[#0f1722] leading-[1.02]">
                  Match Predictions
                </h1>
              </div>
              <p className="mt-1 text-[14px] text-[#64748b] max-w-2xl">
                Simple cricket predictions with transparent points. Submit each prediction once per match before it closes.
              </p>
            </div>

            {!isAuthenticated && (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#0f1a2b] text-white text-[13px] font-semibold"
              >
                <Lock className="w-3.5 h-3.5" />
                Log In to Predict
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            {matches.length > 0 && (
              <label className="inline-flex flex-wrap items-center gap-2.5 bg-white border border-[#cbd5e1] rounded-[5px] px-3.5 py-2 text-[13px]">
                <span className="font-semibold text-[#475569]">Selected Match:</span>
                <select
                  value={selectedMatch?.id ?? ''}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  aria-label="Select match for predictions"
                  className="bg-transparent font-bold text-[#0f1722] focus:outline-none"
                >
                  {matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.teamA.name} vs {m.teamB.name} ({m.format} · {m.status})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Transparent Points Legend */}
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono">
              <span className="px-2 py-1 rounded-[3px] bg-white border border-[#e2e8f0] text-[#334155]">
                Winner <strong>+{rules.MATCH_WINNER}</strong>
              </span>
              <span className="px-2 py-1 rounded-[3px] bg-white border border-[#e2e8f0] text-[#334155]">
                Top Batter <strong>+{rules.TOP_BATTER}</strong>
              </span>
              <span className="px-2 py-1 rounded-[3px] bg-white border border-[#e2e8f0] text-[#334155]">
                Top Bowler <strong>+{rules.TOP_BOWLER}</strong>
              </span>
              <span className="px-2 py-1 rounded-[3px] bg-white border border-[#e2e8f0] text-[#334155]">
                1st Inn Score <strong>+{rules.FIRST_INNINGS_SCORE}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-10">
        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-[4px] border flex flex-wrap items-center justify-between gap-3 text-[13px] ${
              feedback.type === 'success'
                ? 'bg-[#e8f6ef] border-[#b6e3cb] text-[#0c7542]'
                : feedback.type === 'auth'
                  ? 'bg-[#fef6e7] border-[#f2d49b] text-[#8a5504]'
                  : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              {feedback.text}
            </span>
            {feedback.type === 'auth' && (
              <Link
                to="/login"
                className="px-3 py-1 rounded-[3px] bg-[#0f1a2b] text-white text-[12px] font-semibold"
              >
                Log In
              </Link>
            )}
          </div>
        )}

        {/* USER PREDICTIONS: A, B, C, D */}
        <section className="space-y-5" aria-labelledby="user-predictions-heading">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#d6dde6] pb-3">
            <div>
              <h2 id="user-predictions-heading" className="text-[20px] font-bold text-[#0f1722]">
                Submit Your Predictions
              </h2>
              <p className="mt-0.5 text-[13px] text-[#64748b]">
                Each category can be submitted once per match. Player choices come strictly from this match's real squads or scorecards.
              </p>
            </div>
            <Link
              to="/leaderboard"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0f8a4f] hover:underline"
            >
              <Trophy className="w-4 h-4" />
              View Fan Leaderboard
            </Link>
          </div>

          {loadingBoard || !board ? (
            <CricketBallLoader label="Loading match prediction options..." />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {board.slots.map((slot) => {
                const submitted = slot.userPrediction;
                const letter = SECTION_LETTERS[slot.category];
                const isWinner = slot.category === 'MATCH_WINNER';
                const isScore = slot.category === 'FIRST_INNINGS_SCORE';
                const selectedDraft = drafts[slot.category] ?? '';

                return (
                  <div
                    key={slot.category}
                    className="glass-light rounded-[6px] p-5 flex flex-col justify-between gap-4 border-t-[3px] border-t-[#0f8a4f]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.06em] text-[#0f8a4f]">
                            {letter}. {slot.category.replace(/_/g, ' ')}
                          </div>
                          <h3 className="text-[16px] font-bold text-[#0f1722] mt-0.5">
                            {slot.title}
                          </h3>
                          <p className="text-[12.5px] text-[#64748b] mt-0.5">
                            {slot.description}
                          </p>
                        </div>
                        <span className="font-mono text-[11.5px] font-bold px-2.5 py-1 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] text-[#0c7542] shrink-0">
                          +{slot.points} pts
                        </span>
                      </div>

                      {submitted ? (
                        <div className="p-3.5 rounded-[5px] bg-[#f8fafc] border border-[#cbd5e1] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[11px] uppercase tracking-[0.04em] text-[#64748b] font-semibold">
                              Your Submitted Pick
                            </div>
                            <div className="text-[14.5px] font-bold text-[#0f1722]">
                              {submitted.selectedLabel}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusChip status={submitted.status} />
                            {submitted.status === 'CORRECT' && (
                              <span className="font-mono text-[12px] font-bold text-[#0c7542]">
                                +{submitted.pointsEarned} pts
                              </span>
                            )}
                          </div>
                        </div>
                      ) : slot.locked ? (
                        <div className="p-3.5 rounded-[5px] bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2 text-[12.5px] text-[#64748b]">
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>{slot.lockReason ?? 'Predictions are closed for this match.'}</span>
                        </div>
                      ) : slot.emptyMessage ? (
                        <div className="p-3.5 rounded-[5px] bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2 text-[12.5px] text-[#64748b]">
                          <Info className="w-4 h-4 shrink-0" />
                          <span>{slot.emptyMessage}</span>
                        </div>
                      ) : isWinner ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {slot.options.map((opt) => {
                            const teamObj =
                              selectedMatch?.teamA.id === opt.id
                                ? selectedMatch.teamA
                                : selectedMatch?.teamB;
                            const active = selectedDraft === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setDrafts((prev) => ({ ...prev, [slot.category]: opt.id }))
                                }
                                className={`p-3.5 rounded-[5px] border flex items-center gap-2.5 text-left ui-transition ${
                                  active
                                    ? 'bg-[#e8f6ef] border-[#0f8a4f] ring-1 ring-[#0f8a4f]'
                                    : 'bg-white border-[#cbd5e1] hover:border-[#0f8a4f]/60'
                                }`}
                              >
                                {teamObj && <TeamBadge team={teamObj} size="sm" />}
                                <div className="min-w-0">
                                  <div className="font-bold text-[14px] text-[#0f1722] truncate">
                                    {opt.label}
                                  </div>
                                  <div className="text-[11px] font-mono text-[#64748b]">
                                    {opt.sublabel}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : isScore ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {slot.options.map((opt) => {
                            const active = selectedDraft === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() =>
                                  setDrafts((prev) => ({ ...prev, [slot.category]: opt.id }))
                                }
                                className={`px-3.5 py-2.5 rounded-[5px] border text-left ui-transition ${
                                  active
                                    ? 'bg-[#e8f6ef] border-[#0f8a4f] ring-1 ring-[#0f8a4f]'
                                    : 'bg-white border-[#cbd5e1] hover:border-[#0f8a4f]/60'
                                }`}
                              >
                                <div className="font-bold text-[13.5px] text-[#0f1722]">
                                  {opt.label}
                                </div>
                                {opt.sublabel && (
                                  <div className="text-[11.5px] text-[#64748b]">
                                    {opt.sublabel}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <select
                          value={selectedDraft}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [slot.category]: e.target.value }))
                          }
                          aria-label={`Select ${slot.title}`}
                          className="w-full px-3 py-2.5 rounded-[5px] bg-white border border-[#cbd5e1] focus:border-[#0f8a4f] text-[13.5px] font-medium text-[#0f1722] focus:outline-none"
                        >
                          <option value="">Choose a player from this match...</option>
                          {slot.options.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label} {opt.sublabel ? `(${opt.sublabel})` : ''}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {!submitted && !slot.locked && !slot.emptyMessage && (
                      <div className="pt-2 border-t border-[#eef2f6] flex justify-end">
                        <button
                          type="button"
                          disabled={!selectedDraft || submittingCat === slot.category}
                          onClick={() => void handleSubmit(slot)}
                          className="px-4 py-2 rounded-[4px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-45 text-white text-[13px] font-semibold ui-transition"
                        >
                          {submittingCat === slot.category ? 'Submitting...' : 'Submit Prediction'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* E. MY PREDICTIONS */}
        <section className="space-y-4" aria-labelledby="my-predictions-heading">
          <div className="border-b border-[#d6dde6] pb-3">
            <h2 id="my-predictions-heading" className="text-[20px] font-bold text-[#0f1722]">
              E. My Predictions
            </h2>
            <p className="mt-0.5 text-[13px] text-[#64748b]">
              Your submitted picks across matches. Status updates to Correct or Incorrect only after the match result is confirmed.
            </p>
          </div>

          {!isAuthenticated ? (
            <div className="glass-light rounded-[6px] p-6 text-center space-y-2">
              <p className="text-[14px] font-semibold text-[#0f1722]">
                Log in to view your prediction history and points earned
              </p>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[4px] bg-[#0f1a2b] text-white text-[13px] font-semibold"
              >
                Log In
              </Link>
            </div>
          ) : myPredictions.length === 0 ? (
            <div className="glass-light rounded-[6px] p-6 text-center text-[13.5px] text-[#64748b]">
              You have not submitted any predictions yet. Pick your options above to compete on the Fan Leaderboard.
            </div>
          ) : (
            <div className="glass-light rounded-[6px] overflow-hidden">
              <div className="overflow-x-auto scroll-slim">
                <table className="w-full text-left border-collapse min-w-[640px] text-[13px]">
                  <thead>
                    <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748b]">
                      <th className="py-3 px-4">Match</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Your Pick</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Points Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f6]">
                    {myPredictions.map((item) => (
                      <tr key={item.id} className="hover:bg-[#f8fafc]">
                        <td className="py-3 px-4 font-semibold text-[#0f1722]">
                          <Link
                            to={`/matches/${item.matchId}`}
                            className="text-[#0f8a4f] hover:underline"
                          >
                            {item.matchLabel}
                          </Link>
                          <div className="text-[11px] font-mono text-[#64748b]">{item.format}</div>
                        </td>
                        <td className="py-3 px-3 text-[#475569]">{item.question}</td>
                        <td className="py-3 px-3 font-semibold text-[#0f1722]">
                          {item.selectedLabel}
                        </td>
                        <td className="py-3 px-3">
                          <StatusChip status={item.status} />
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#0c7542]">
                          {item.status === 'CORRECT' ? `+${item.pointsEarned}` : '0'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* F. GEMINI AI MATCH ANALYSIS (STRICTLY SEPARATE FROM USER PREDICTIONS) */}
        {selectedMatch && (
          <section className="space-y-5" aria-labelledby="gemini-ai-prediction-heading">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#d6dde6] pb-3">
              <div>
                <h2
                  id="gemini-ai-prediction-heading"
                  className="text-[20px] font-bold text-[#0f1722] inline-flex items-center gap-2"
                >
                  <Sparkles className="w-5 h-5 text-[#0f8a4f]" />
                  F. Gemini AI Match Analysis
                </h2>
                <p className="mt-0.5 text-[13px] text-[#64748b]">
                  AI-estimated outlook based strictly on available match data. These are estimates, not guaranteed outcomes.
                </p>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#0c7542] bg-[#e8f6ef] border border-[#b6e3cb] px-2.5 py-1 rounded-[3px]">
                AI Estimate Only
              </span>
            </div>

            <div className="glass-light rounded-[6px] p-5 space-y-4">
              {winProb ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[14px] font-bold">
                    <span className="text-[#0c7542]">
                      {selectedMatch.teamA.name} · {winProb.teamAPct}% (est.)
                    </span>
                    <span className="text-[#334155]">
                      {selectedMatch.teamB.name} · {winProb.teamBPct}% (est.)
                    </span>
                  </div>
                  <div className="h-3.5 w-full bg-[#e2e8f0] rounded-[3px] overflow-hidden flex">
                    <div
                      className="h-full bg-[#0f8a4f] transition-all duration-300"
                      style={{ width: `${winProb.teamAPct}%` }}
                    />
                    <div
                      className="h-full bg-[#64748b] transition-all duration-300"
                      style={{ width: `${winProb.teamBPct}%` }}
                    />
                  </div>
                  <p className="text-[13px] text-[#475569]">
                    Based on {winProb.basis},{' '}
                    <strong>
                      {winProb.teamAPct >= winProb.teamBPct
                        ? selectedMatch.teamA.name
                        : selectedMatch.teamB.name}
                    </strong>{' '}
                    carries the higher estimated win chance.
                  </p>
                </div>
              ) : (
                <p className="text-[13px] text-[#64748b] flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  Insufficient data to compute win probabilities for this fixture.
                </p>
              )}

              {(supportedTopBatter || supportedTopBowler) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#eef2f6]">
                  {supportedTopBatter && (
                    <div className="text-[13px]">
                      <span className="text-[11px] uppercase font-semibold text-[#64748b] block">
                        Top Batter (Recorded)
                      </span>
                      <PlayerLink name={supportedTopBatter.name} />{' '}
                      <span className="font-mono text-[#475569]">
                        · {supportedTopBatter.runs} ({supportedTopBatter.balls})
                      </span>
                    </div>
                  )}
                  {supportedTopBowler && (
                    <div className="text-[13px]">
                      <span className="text-[11px] uppercase font-semibold text-[#64748b] block">
                        Top Bowler (Recorded)
                      </span>
                      <PlayerLink name={supportedTopBowler.name} />{' '}
                      <span className="font-mono text-[#475569]">
                        · {supportedTopBowler.wickets} wkts (Econ {supportedTopBowler.economy.toFixed(2)})
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <AiMatchAnalysisCard match={selectedMatch} />
          </section>
        )}
      </div>
    </div>
  );
}
