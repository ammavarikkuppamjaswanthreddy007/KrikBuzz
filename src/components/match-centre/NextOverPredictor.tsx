import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Loader2, Lock, Target } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { matchService } from '../../services/matchService';
import type { OverPredictionState, RunBucket } from '../../types/cricket';

const BUCKETS: { id: RunBucket; label: string; hint: string }[] = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over / wicket pressure' },
  { id: '6-10', label: '6–10 runs', hint: 'Balanced rotation / 1 boundary' },
  { id: '11+', label: '11+ runs', hint: 'Big over / multiple boundaries' },
];

interface NextOverPredictorProps {
  matchId: string;
  refreshSignal?: number;
  settledBanner?: string | null;
}

export function NextOverPredictor({
  matchId,
  refreshSignal = 0,
  settledBanner,
}: NextOverPredictorProps) {
  const { isAuthenticated, token, refreshProfile } = useAuth();
  const [state, setState] = useState<OverPredictionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    matchService
      .fetchOverPredictions(matchId, token)
      .then((res) => {
        if (!cancelled) {
          setState(res);
          setErrorMsg(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Unable to load over predictions.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [matchId, token, refreshSignal]);

  async function pickBucket(bucket: RunBucket) {
    if (!state || submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!isAuthenticated || !token) {
      setErrorMsg('Please log in to submit your next-over prediction.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await matchService.submitOverPrediction({
        matchId,
        overNumber: state.openOverNumber,
        bucket,
        token,
      });
      setState(updated);
      setSuccessMsg(
        `Locked in "${bucket}" for Over ${updated.openOverNumber}. Scores automatically after over completes.`
      );
      void refreshProfile();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Prediction could not be saved.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="glass-light rounded-[6px] border-t-[3px] border-t-[#b87508] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-white/60 border-b border-[#e2e8f0]/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#b87508]" />
            <div>
              <h3 className="text-[14px] font-bold text-[#0f1722] leading-none">
                Next-Over Run Bucket Prediction
              </h3>
              <p className="mt-1 text-[11px] text-[#64748b]">
                Exact: <strong className="text-[#0c7542]">+10 pts</strong> · Adjacent:{' '}
                <strong className="text-[#9b6206]">+3 pts</strong> · Miss: 0 pts · 1 pick per over
              </p>
            </div>
          </div>

          {state && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-[#0f1a2b] text-white text-[11px] font-mono">
              <Clock className="w-3 h-3 text-[#f4b942]" />
              Over {state.openOverNumber} · locks in {state.ballsUntilLock}b
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {settledBanner && (
            <div className="px-3.5 py-2.5 rounded-[4px] bg-[#e8f6ef] border border-[#b6e3cb] text-[12px] font-semibold text-[#0c7542]">
              {settledBanner}
            </div>
          )}

          {loading ? (
            <div className="py-6 text-center text-[12px] text-[#64748b] animate-skeleton">
              Loading live over prediction window...
            </div>
          ) : state ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {BUCKETS.map((b) => {
                  const isPicked = state.userOpenPrediction?.bucket === b.id;
                  const alreadyPicked = Boolean(state.userOpenPrediction);
                  const count = state.poolCounts[b.id] ?? 0;
                  const pct =
                    state.totalPoolVotes > 0
                      ? Math.round((count / state.totalPoolVotes) * 100)
                      : 0;

                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={alreadyPicked || submitting}
                      onClick={() => void pickBucket(b.id)}
                      className={`relative overflow-hidden text-left p-4 rounded-[5px] border ui-transition ${
                        isPicked
                          ? 'border-[#0f8a4f] bg-[#e8f6ef]'
                          : alreadyPicked
                            ? 'border-[#e2e8f0] bg-[#f8fafc] opacity-75 cursor-not-allowed'
                            : 'border-[#dce3ec] bg-white/85 hover:border-[#0f8a4f] hover:bg-[#e8f6ef]/40'
                      }`}
                    >
                      <span
                        className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                          isPicked ? 'bg-[#0f8a4f]/15' : 'bg-[#cbd5e1]/30'
                        }`}
                        style={{ width: `${pct}%` }}
                        aria-hidden="true"
                      />
                      <div className="relative space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-bold text-[#0f1722]">{b.label}</span>
                          {isPicked ? (
                            <CheckCircle2 className="w-4 h-4 text-[#0f8a4f]" />
                          ) : submitting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#64748b]" />
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[#64748b]">{b.hint}</p>
                        <div className="pt-1 font-mono text-[11px] text-[#475569]">
                          {count} picks ({pct}%)
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {!isAuthenticated && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[4px] bg-[#fef6e7]/80 border border-[#f2d49b] text-[12px] text-[#8a5504]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Login required to lock in Over {state.openOverNumber} prediction
                  </span>
                  <Link
                    to="/login"
                    className="px-3 py-1 rounded-[3px] bg-[#0f1a2b] text-white text-[11px] font-semibold"
                  >
                    Login
                  </Link>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-[4px] bg-[#fef2f2] border border-[#fecaca] flex items-center gap-2 text-[12px] text-[#991b1b]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-[4px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-center gap-2 text-[12px] text-[#0c7542]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Persisted User Over-Prediction History */}
      {isAuthenticated && state && state.history.length > 0 && (
        <div className="glass-light rounded-[6px] overflow-hidden">
          <div className="px-4 sm:px-5 py-3 bg-white/60 border-b border-[#e2e8f0]/80">
            <h4 className="text-[13px] font-bold text-[#0f1722]">
              Your Over Prediction History (SQLite)
            </h4>
          </div>
          <div className="overflow-x-auto scroll-slim">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e8f0] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748b]">
                  <th className="py-2 px-4">Over</th>
                  <th className="py-2 px-3">Your Pick</th>
                  <th className="py-2 px-3">Actual Runs</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f6]">
                {state.history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-[#0f1722]">
                      Ov {h.overNumber}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#334155]">
                      {h.bucket}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#475569]">
                      {h.actualRuns !== null ? `${h.actualRuns} (${h.actualBucket})` : 'Waiting...'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-semibold uppercase ${
                          h.status === 'EXACT'
                            ? 'bg-[#e8f6ef] text-[#0c7542]'
                            : h.status === 'ADJACENT'
                              ? 'bg-[#fef6e7] text-[#9b6206]'
                              : h.status === 'MISS'
                                ? 'bg-[#fef2f2] text-[#991b1b]'
                                : 'bg-[#eef2f6] text-[#475569]'
                        }`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0f1722]">
                      {h.pointsAwarded !== null ? `+${h.pointsAwarded}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
