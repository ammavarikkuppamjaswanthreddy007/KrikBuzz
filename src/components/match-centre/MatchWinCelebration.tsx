import { useEffect, useState, type CSSProperties } from 'react';
import { Trophy, X } from 'lucide-react';
import type { TeamInfo } from '../../types/cricket';
import { TeamBadge } from '../common/TeamBadge';

interface MatchWinCelebrationProps {
  matchId: string;
  winnerName: string;
  winnerTeam?: TeamInfo | null;
  loserName?: string | null;
  finalScoreSummary?: string | null;
  resultText: string;
  playerOfTheMatch?: string | null;
  accentHex?: string;
  onViewScorecard: () => void;
  onClose: () => void;
}

interface ConfettiSpec {
  left: string;
  width: number;
  height: number;
  color: string;
  delay: string;
  duration: string;
  driftX: string;
  spinDeg: string;
  borderRadius: string;
}

const CONFETTI_COLORS = [
  '#1fb86c', // cricket green
  '#f4b942', // championship gold
  '#38bdf8', // sky
  '#fb7185', // coral
  '#ffffff', // white
  '#a78bfa', // violet
  '#facc15', // amber
];

// Deterministic paper-piece layout (no random flicker on re-renders)
const CONFETTI_PIECES: ConfettiSpec[] = Array.from({ length: 44 }, (_, i) => {
  const spread = ((i * 23) % 98) + 1;
  const delaySec = ((i * 7) % 14) * 0.08;
  const durSec = 2.9 + ((i * 11) % 10) * 0.16;
  const drift = ((i % 2 === 0 ? 1 : -1) * (16 + ((i * 13) % 44)));
  const spin = (i % 2 === 0 ? 1 : -1) * (360 + ((i * 47) % 360));
  const isRibbon = i % 3 === 0;
  return {
    left: `${spread}%`,
    width: isRibbon ? 5 : 8,
    height: isRibbon ? 13 : 6,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: `${delaySec.toFixed(2)}s`,
    duration: `${durSec.toFixed(2)}s`,
    driftX: `${drift}px`,
    spinDeg: `${spin}deg`,
    borderRadius: i % 5 === 0 ? '999px' : '1.5px',
  };
});

const CONFETTI_STOP_MS = 5200;

/**
 * Championship-style match victory celebration overlay.
 * - Fixed-position: never shifts or resizes existing layout.
 * - Leaves the top scoreboard visible & readable underneath.
 * - Automatically stops confetti after ~5.2s and cleans up timers on unmount/match switch.
 */
export function MatchWinCelebration({
  matchId,
  winnerName,
  winnerTeam,
  loserName,
  finalScoreSummary,
  resultText,
  playerOfTheMatch,
  accentHex = '#0f8a4f',
  onViewScorecard,
  onClose,
}: MatchWinCelebrationProps) {
  const [confettiActive, setConfettiActive] = useState(true);

  useEffect(() => {
    setConfettiActive(true);
    const timer = window.setTimeout(() => {
      setConfettiActive(false);
    }, CONFETTI_STOP_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [matchId]);

  const upperWinner = winnerName.toUpperCase();

  return (
    <div
      data-celebration-match-id={matchId}
      className="fixed inset-0 z-[70] pointer-events-none flex items-end sm:items-end justify-center p-4 sm:p-6 pb-8 sm:pb-10"
    >
      {/* Colourful paper confetti burst from the top across the viewport (click-through) */}
      {confettiActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 overflow-hidden pointer-events-none"
        >
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={`${matchId}-${idx}`}
              className="kbz-confetti-piece fixed top-0 block"
              style={
                {
                  left: piece.left,
                  width: `${piece.width}px`,
                  height: `${piece.height}px`,
                  backgroundColor: piece.color,
                  borderRadius: piece.borderRadius,
                  '--fall-delay': piece.delay,
                  '--fall-dur': piece.duration,
                  '--drift-x': piece.driftX,
                  '--spin-deg': piece.spinDeg,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Championship presentation card — positioned lower so the top scoreboard remains visible */}
      <div
        role="dialog"
        aria-modal="false"
        aria-live="assertive"
        aria-label={`${winnerName} won the match`}
        className="kbz-victory-card pointer-events-auto relative w-full max-w-lg rounded-[12px] overflow-hidden border border-[#f4b942]/60 bg-[#0b1524]/96 backdrop-blur-md text-white shadow-[0_24px_60px_rgba(6,12,22,0.52)]"
      >
        {/* Top metallic gold broadcast accent bar */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${accentHex} 0%, #f4b942 50%, ${accentHex} 100%)`,
          }}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close victory celebration"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[#cbd5e1] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-5 sm:px-6 pt-5 pb-5 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
          {/* Animated trophy crest illustration */}
          <div className="relative shrink-0 flex flex-col items-center gap-2">
            <div className="kbz-trophy-pop w-14 h-14 rounded-full bg-gradient-to-br from-[#3a2c0f] to-[#1e1708] border border-[#f4b942]/75 flex items-center justify-center">
              <Trophy className="w-7 h-7 text-[#f4b942]" strokeWidth={2.2} />
            </div>
            {winnerTeam && <TeamBadge team={winnerTeam} size="sm" onDark />}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5 pr-0 sm:pr-6">
            <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#2dd483]">
              Final Match Presentation
            </div>

            <h2 className="text-[20px] sm:text-[22px] font-extrabold leading-tight tracking-[-0.01em]">
              <span
                className="px-2 py-0.5 rounded-[4px] mr-1.5 inline-block text-white"
                style={{
                  background: `linear-gradient(135deg, ${accentHex} 0%, #0f8a4f 100%)`,
                  boxShadow: '0 2px 10px rgba(15, 138, 79, 0.35)',
                }}
              >
                {upperWinner}
              </span>
              <span className="text-[#f8fafc]">WON THE MATCH!</span>
            </h2>

            {loserName && (
              <p className="text-[14px] font-semibold text-[#e2e8f0]">
                {winnerName} defeated {loserName}.
              </p>
            )}

            {finalScoreSummary && (
              <p className="font-mono text-[12px] text-[#f8fafc] bg-white/10 border border-white/15 rounded-[4px] px-2.5 py-1 inline-block num-tabular">
                {finalScoreSummary}
              </p>
            )}

            <p className="text-[13px] text-[#cbd5e1]">
              <span className="text-[#94a3b8] font-medium">Final result: </span>
              {resultText}
            </p>

            {playerOfTheMatch && (
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#2a200b] border border-[#f4b942]/45 text-[12px]">
                  <span className="text-[#f4b942] font-semibold">Man of the Match:</span>
                  <span className="text-white font-bold">{playerOfTheMatch}</span>
                </span>
              </div>
            )}

            <div className="pt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={onViewScorecard}
                className="px-4 py-1.5 rounded-[5px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[12.5px] font-semibold transition-colors"
              >
                View Full Scorecard
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-[5px] bg-white/10 hover:bg-white/20 text-[#e2e8f0] text-[12.5px] font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
