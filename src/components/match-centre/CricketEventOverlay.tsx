import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { BallOutcome } from '../../types/cricket';

export interface LiveDeliveryFlash {
  id: string;
  seq: number;
  over: string;
  outcome: BallOutcome;
  runs: number;
  isWicket: boolean;
  isBoundary: boolean;
  headline: string;
  description?: string;
}

type DismissalKind = 'bowled' | 'hitwicket' | 'caught' | 'lbw' | 'runout' | 'stumped' | 'other';

function detectDismissalKind(event: LiveDeliveryFlash): DismissalKind {
  const text = `${event.headline} ${event.description ?? ''}`.toLowerCase();
  if (text.includes('hit wicket') || text.includes('hit-wicket')) return 'hitwicket';
  if (
    text.includes('bowled') ||
    text.includes('clean bowled') ||
    text.includes('castled') ||
    text.includes('hits the stumps') ||
    text.includes('rattles the stumps')
  ) {
    return 'bowled';
  }
  if (text.includes('run out') || text.includes('run-out')) return 'runout';
  if (text.includes('lbw') || text.includes('leg before')) return 'lbw';
  if (text.includes('stumped')) return 'stumped';
  if (text.includes('catch') || text.includes('caught') || text.includes('edged')) return 'caught';
  return 'other';
}

function dismissalLabel(kind: DismissalKind): string {
  switch (kind) {
    case 'bowled':
      return 'BOWLED';
    case 'hitwicket':
      return 'HIT WICKET';
    case 'caught':
      return 'CAUGHT';
    case 'lbw':
      return 'LBW';
    case 'runout':
      return 'RUN OUT';
    case 'stumped':
      return 'STUMPED';
    default:
      return 'WICKET';
  }
}

interface CricketEventOverlayProps {
  event: LiveDeliveryFlash | null;
  isLive?: boolean;
  isSimulatedFeed?: boolean;
  connected?: boolean;
}

function playQuietCue(kind: 'stumps' | 'boundary' | 'neutral') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = kind === 'stumps' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(
      kind === 'stumps' ? 240 : kind === 'boundary' ? 460 : 300,
      now
    );
    gain.gain.setValueAtTime(kind === 'neutral' ? 0.025 : 0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.18);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 300);
  } catch {
    // Ignore browser autoplay limits
  }
}

/**
 * Simple, lightweight cricket pitch & ball indicator.
 * - No human figures, no exaggerated flying, no blocking delays.
 * - Stumps react ONLY on bowled / hit-wicket dismissals.
 */
export function CricketEventOverlay({
  event,
  isLive = false,
  isSimulatedFeed = false,
  connected = true,
}: CricketEventOverlayProps) {
  const [muted, setMuted] = useState(true);
  const [flash, setFlash] = useState(false);
  const lastCueId = useRef<string | null>(null);

  const isSix = Boolean(event && (event.outcome === '6' || event.runs === 6));
  const isFour = Boolean(event && !isSix && (event.outcome === '4' || event.runs === 4));
  const isWicket = Boolean(event && (event.isWicket || event.outcome === 'W'));
  const dismissalKind: DismissalKind = event && isWicket ? detectDismissalKind(event) : 'other';
  const breakStumps =
    flash && isWicket && (dismissalKind === 'bowled' || dismissalKind === 'hitwicket');

  useEffect(() => {
    if (!event) return;
    setFlash(true);

    if (!muted && lastCueId.current !== event.id) {
      lastCueId.current = event.id;
      const cue =
        isWicket && (dismissalKind === 'bowled' || dismissalKind === 'hitwicket')
          ? 'stumps'
          : isSix || isFour
            ? 'boundary'
            : 'neutral';
      playQuietCue(cue);
    }

    const timer = window.setTimeout(() => setFlash(false), 1800);
    return () => window.clearTimeout(timer);
  }, [event, muted, isWicket, isSix, isFour, dismissalKind]);

  if (!isLive && !event) return null;

  const badge = !event
    ? 'LIVE PITCH'
    : isWicket
      ? `WICKET · ${dismissalLabel(dismissalKind)}`
      : isSix
        ? 'SIX!'
        : isFour
          ? 'FOUR!'
          : event.outcome === '0'
            ? 'DOT'
            : event.outcome === 'Wd'
              ? 'WIDE'
              : event.outcome === 'Nb'
                ? 'NO BALL'
                : `+${event.runs}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-3 pt-3 border-t border-[#22334d] flex items-center justify-between gap-3 text-[12.5px] text-[#c3d0e0]"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {/* Minimal compact cricket ball + pitch icon (rotates subtly on real delivery) */}
        <svg
          key={event?.id ?? 'idle'}
          viewBox="0 0 88 26"
          className="w-22 h-6.5 shrink-0"
          aria-hidden="true"
        >
          {/* Quiet turf pitch line */}
          <rect x="4" y="18" width="66" height="4" rx="2" fill="#bfa67f" opacity="0.45" />
          {/* Three compact stumps at batter end */}
          <line x1="72" y1="22" x2="72" y2="8" stroke="#f3e2be" strokeWidth="1.4" strokeLinecap="round" />
          <line
            x1="76"
            y1="22"
            x2="76"
            y2="8"
            stroke="#f3e2be"
            strokeWidth="1.4"
            strokeLinecap="round"
            style={{
              transformOrigin: '76px 22px',
              transform: breakStumps ? 'rotate(16deg)' : 'none',
              transition: 'transform 220ms ease-out',
            }}
          />
          <line
            x1="80"
            y1="22"
            x2="80"
            y2="8"
            stroke="#f3e2be"
            strokeWidth="1.4"
            strokeLinecap="round"
            style={{
              transformOrigin: '80px 22px',
              transform: breakStumps ? 'rotate(24deg)' : 'none',
              transition: 'transform 240ms ease-out',
            }}
          />
          {/* Bails */}
          <line
            x1="72"
            y1="8"
            x2="80"
            y2="8"
            stroke="#e5b34c"
            strokeWidth="1.3"
            strokeLinecap="round"
            style={{
              opacity: breakStumps ? 0 : 1,
              transform: breakStumps ? 'translate(4px, -5px) rotate(32deg)' : 'none',
              transition: 'all 260ms ease-out',
            }}
          />
          {/* Small leather cricket ball moving & rotating smoothly ONLY on real connected delivery */}
          <g
            style={{
              transform: connected && flash ? 'translateX(50px)' : 'translateX(0px)',
              transition: connected && flash ? 'transform 480ms cubic-bezier(0.25, 0.46, 0.45, 0.94)' : 'none',
            }}
          >
            <g className={connected && flash ? 'cricket-ball-spin' : ''} style={{ transformOrigin: '14px 14px' }}>
              <circle cx="14" cy="14" r="4.5" fill="#b91c1c" />
              <path d="M10.5 14.5 Q14 11.8 17.5 13.8" fill="none" stroke="#f8fafc" strokeWidth="0.9" />
            </g>
          </g>
        </svg>

        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`px-2 py-0.5 rounded-[3px] font-mono text-[11px] font-semibold uppercase ${
              isWicket
                ? 'bg-[#2a1d08] text-[#fcd34d] border border-[#b87508]/60'
                : isSix || isFour
                  ? 'bg-[#0b2a1c] text-[#4ade80] border border-[#1fb86c]/60'
                  : 'bg-white/10 text-[#d4dfec]'
            }`}
          >
            {badge}
          </span>
          {event && <span className="font-mono text-[11px] text-[#9cb0c9]">Ov {event.over}</span>}
          <span className="truncate text-[#b4c4d8]">
            {!connected
              ? 'Live feed disconnected — attempting to reconnect...'
              : event
                ? event.headline
                : isSimulatedFeed
                  ? 'Waiting for next simulated delivery'
                  : 'No live delivery stream for this match'}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] bg-white/10 hover:bg-white/15 text-[11px] font-mono text-white shrink-0 ui-transition"
        aria-label={muted ? 'Unmute sound cue' : 'Mute sound cue'}
      >
        {muted ? <VolumeX className="w-3.5 h-3.5 text-[#9cb0c9]" /> : <Volume2 className="w-3.5 h-3.5 text-[#2dd483]" />}
        <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
      </button>
    </div>
  );
}
