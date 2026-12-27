import { useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { aiService, type AiMatchPredictionResult } from '../../services/aiService';
import type { MatchRecord } from '../../types/cricket';

/**
 * Gemini-powered Live Match Analysis card.
 * Estimates outcomes strictly from actual match state via POST /api/ai/predict.
 * Never fabricates answers when GEMINI_API_KEY is missing or unavailable.
 */
export function AiMatchAnalysisCard({ match }: { match: MatchRecord }) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AiMatchPredictionResult | null>(null);
  const [analysisScoreSig, setAnalysisScoreSig] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const currentScoreSig = match.innings
    .map((i) => `${i.battingTeamId}:${i.runs}/${i.wickets}(${i.overs})`)
    .join('|');
  const scoreMovedSinceAnalysis =
    analysis !== null && analysisScoreSig !== null && analysisScoreSig !== currentScoreSig;

  async function runAnalysis() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await aiService.predictMatch(match.id);
      setAnalysis(result);
      setAnalysisScoreSig(currentScoreSig);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI match outlook right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-light rounded-[6px] border-t-[3px] border-t-[#0f8a4f] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[4px] bg-[#e8f6ef] border border-[#b6e3cb] inline-flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#0f8a4f]" />
          </span>
          <div>
            <h3 className="text-[14px] font-bold text-[#0f1722] leading-none">
              Gemini AI Match Analysis &amp; Prediction
            </h3>
            <p className="mt-1 text-[11.5px] text-[#64748b]">
              Estimated winner, win probability, and key factors grounded in current match data — not guaranteed results
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void runAnalysis()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[#0f1a2b] hover:bg-[#192b46] disabled:opacity-60 text-white text-[12px] font-semibold ui-transition shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : analysis ? (
            <RefreshCw className="w-3.5 h-3.5 text-[#2dd483]" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-[#2dd483]" />
          )}
          {loading ? 'Analysing...' : analysis ? 'Refresh Analysis' : 'Generate AI Analysis'}
        </button>
      </div>

      {/* Grounded match context strip (Toss + Current Situation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
        <div className="px-3 py-2 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0]">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
            Toss
          </div>
          <div className="mt-0.5 font-medium text-[#0f1722]">
            {match.toss ?? <span className="text-[#94a3b8] italic">Not available yet</span>}
          </div>
        </div>
        <div className="px-3 py-2 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0]">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#64748b]">
            Current Match Situation
          </div>
          <div className="mt-0.5 font-semibold text-[#0c7542]">{match.statusNote}</div>
        </div>
      </div>

      {scoreMovedSinceAnalysis && (
        <div className="px-3 py-2 rounded-[4px] bg-[#fef6e7] border border-[#f2d49b] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#9b6206]">
          <span>New match score data arrived since this estimate.</span>
          <button
            type="button"
            onClick={() => void runAnalysis()}
            className="font-semibold underline hover:text-[#784905]"
          >
            Update analysis
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-[4px] bg-[#fef2f2] border border-[#fecaca] flex items-start gap-2 text-[12px] text-[#991b1b]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
          <span>
            {errorMsg.toLowerCase().includes('not configured')
              ? 'Not enough information for a reliable prediction. AI Match Analysis is waiting for a configured Gemini API key.'
              : errorMsg}
          </span>
        </div>
      )}

      {analysis && (
        <div className="space-y-3 pt-2 border-t border-[#e2e8f0] kbz-tab-enter">
          {(analysis.predictedWinner || analysis.predictedResult) && (
            <div className="p-3 rounded-[4px] bg-[#e8f6ef]/70 border border-[#b6e3cb] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              {analysis.predictedWinner && (
                <div>
                  <span className="text-[#475569] font-medium">Favoured (est.): </span>
                  <strong className="text-[#0c7542]">{analysis.predictedWinner}</strong>
                </div>
              )}
              {analysis.predictedResult && (
                <span className="text-[12px] font-medium text-[#1e293b]">
                  {analysis.predictedResult}
                </span>
              )}
            </div>
          )}

          <p className="text-[13px] leading-relaxed text-[#1e293b]">{analysis.summary}</p>

          {analysis.estimatedWinProbability && (
            <div className="p-3 rounded-[4px] bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono font-semibold">
                <span className="text-[#0c7542]">
                  {analysis.estimatedWinProbability.teamAName}{' '}
                  {analysis.estimatedWinProbability.teamAPercent}% (est.)
                </span>
                {typeof analysis.estimatedWinProbability.drawPercent === 'number' &&
                  analysis.estimatedWinProbability.drawPercent > 0 && (
                    <span className="text-[#9b6206]">
                      Draw {analysis.estimatedWinProbability.drawPercent}% (est.)
                    </span>
                  )}
                <span className="text-[#334155]">
                  {analysis.estimatedWinProbability.teamBName}{' '}
                  {analysis.estimatedWinProbability.teamBPercent}% (est.)
                </span>
              </div>
              <div className="h-2.5 w-full bg-[#e2e8f0] rounded-[2px] overflow-hidden flex">
                <div
                  className="h-full bg-[#0f8a4f] transition-all duration-500"
                  style={{ width: `${analysis.estimatedWinProbability.teamAPercent}%` }}
                />
                {typeof analysis.estimatedWinProbability.drawPercent === 'number' &&
                  analysis.estimatedWinProbability.drawPercent > 0 && (
                    <div
                      className="h-full bg-[#d97706] transition-all duration-500"
                      style={{ width: `${analysis.estimatedWinProbability.drawPercent}%` }}
                    />
                  )}
                <div
                  className="h-full bg-[#64748b] transition-all duration-500"
                  style={{ width: `${analysis.estimatedWinProbability.teamBPercent}%` }}
                />
              </div>
            </div>
          )}

          {analysis.keyFactors.length > 0 && (
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#64748b] mb-1">
                Key Factors
              </h4>
              <ul className="space-y-1 text-[12px] text-[#334155] list-disc pl-5">
                {analysis.keyFactors.map((factor, i) => (
                  <li key={i}>{factor}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[10.5px] font-mono text-[#64748b]">
            {analysis.disclaimer} ({analysis.model})
          </p>
        </div>
      )}
    </div>
  );
}
