import { useEffect, useState } from 'react';
import type { BallOutcome, MatchStatus } from '../../types/cricket';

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

export interface ScoreChangeFlash {
  id: string;
  kind: 'RUNS' | 'WICKET' | 'OVER';
  label: string;
  sublabel: string;
}

type DeliveryKind =
  | 'dot'
  | 'single'
  | 'double'
  | 'four'
  | 'six'
  | 'bowled'
  | 'lbw'
  | 'caught'
  | 'runout'
  | 'wide'
  | 'noball'
  | 'idle';

type EventVisual = {
  label: string;
  sublabel?: string;
  tone: 'neutral' | 'score' | 'four' | 'six' | 'wicket' | 'extra' | 'interruption';
  kind: DeliveryKind;
};

function classifyDelivery(event: LiveDeliveryFlash): EventVisual {
  if (event.isWicket || event.outcome === 'W') {
    const text = `${event.headline} ${event.description ?? ''}`.toLowerCase();
    if (text.includes('hit wicket') || text.includes('hit-wicket')) {
      return { label: 'HIT WICKET!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'bowled' };
    }
    if (
      text.includes('bowled') ||
      text.includes('rattles the stumps') ||
      text.includes('hits the stumps') ||
      text.includes('castled')
    ) {
      return { label: 'BOWLED!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'bowled' };
    }
    if (text.includes('lbw') || text.includes('leg before')) {
      return { label: 'LBW!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'lbw' };
    }
    if (text.includes('run out') || text.includes('run-out')) {
      return { label: 'RUN OUT!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'runout' };
    }
    if (text.includes('stumped')) {
      return { label: 'STUMPED!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'caught' };
    }
    if (text.includes('catch') || text.includes('caught') || text.includes('edged')) {
      return { label: 'CAUGHT!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'caught' };
    }
    return { label: 'WICKET!', sublabel: `Ov ${event.over}`, tone: 'wicket', kind: 'caught' };
  }

  if (event.outcome === '6' || event.runs === 6) {
    return { label: 'SIX!', sublabel: `+6 · Ov ${event.over}`, tone: 'six', kind: 'six' };
  }
  if (event.outcome === '4' || event.runs === 4) {
    return { label: 'FOUR!', sublabel: `+4 · Ov ${event.over}`, tone: 'four', kind: 'four' };
  }
  if (event.outcome === 'Wd') {
    return { label: 'WIDE', sublabel: `+1 · Ov ${event.over}`, tone: 'extra', kind: 'wide' };
  }
  if (event.outcome === 'Nb') {
    return { label: 'NO BALL', sublabel: `Free Hit · Ov ${event.over}`, tone: 'extra', kind: 'noball' };
  }
  if (event.outcome === '0' || event.runs === 0) {
    return { label: 'DOT BALL', sublabel: `Ov ${event.over}`, tone: 'neutral', kind: 'dot' };
  }
  if (event.runs === 1) {
    return { label: 'SINGLE', sublabel: `+1 · Ov ${event.over}`, tone: 'score', kind: 'single' };
  }
  if (event.runs === 2) {
    return { label: 'DOUBLE', sublabel: `+2 · Ov ${event.over}`, tone: 'score', kind: 'double' };
  }
  return { label: `${event.runs} RUNS`, sublabel: `Ov ${event.over}`, tone: 'score', kind: 'double' };
}

function detectMatchStatusInterrupt(statusNote: string): EventVisual | null {
  const s = statusNote.toLowerCase();
  if (s.includes('rain')) return { label: 'RAIN DELAY', tone: 'interruption', kind: 'idle' };
  if (s.includes('interrupt') || s.includes('bad light') || s.includes('delayed')) {
    return { label: 'MATCH INTERRUPTED', tone: 'interruption', kind: 'idle' };
  }
  if (s.includes('innings break')) return { label: 'INNINGS BREAK', tone: 'interruption', kind: 'idle' };
  return null;
}

function DeliveryGraphic({ kind, id }: { kind: DeliveryKind; id: string }) {
  return (
    <svg
      key={`${kind}-${id}`}
      viewBox="0 0 104 22"
      className="w-26 h-5 mt-1 block overflow-visible"
      aria-hidden="true"
    >
      {/* 1. DOT BALL: ball stops dead with subtle flat ripple */}
      {kind === 'dot' && (
        <>
          <line x1="8" y1="15" x2="74" y2="15" stroke="#94a3b8" strokeWidth="1.2" opacity="0.35" />
          <circle cx="46" cy="15" r="2" fill="none" stroke="#94a3b8" strokeWidth="1" className="anim-dot-ripple" />
          <circle cx="10" cy="13" r="2.3" fill="#94a3b8" className="anim-dot-ball" />
        </>
      )}

      {/* 2. SINGLE: crisp green glide between wickets */}
      {kind === 'single' && (
        <>
          <line x1="18" y1="16" x2="18" y2="6" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.5" />
          <line x1="84" y1="16" x2="84" y2="6" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.5" />
          <line x1="18" y1="14" x2="84" y2="14" stroke="#2dd483" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.45" />
          <circle cx="24" cy="12" r="2.4" fill="#4ade80" className="anim-single-ball" />
        </>
      )}

      {/* 3. DOUBLE: twin runners shuttling back and forth between creases */}
      {kind === 'double' && (
        <>
          <line x1="22" y1="17" x2="22" y2="5" stroke="#cbd5e1" strokeWidth="1.3" opacity="0.55" />
          <line x1="80" y1="17" x2="80" y2="5" stroke="#cbd5e1" strokeWidth="1.3" opacity="0.55" />
          <circle cx="32" cy="8" r="2.2" fill="#4ade80" className="anim-double-a" />
          <circle cx="32" cy="15" r="2.2" fill="#f4b942" className="anim-double-b" />
        </>
      )}

      {/* 4. FOUR: blazing turf laser straight to flashing boundary rope */}
      {kind === 'four' && (
        <>
          <line x1="6" y1="15" x2="90" y2="15" stroke="#1fb86c" strokeWidth="2.1" strokeLinecap="round" className="anim-four-track" />
          <line x1="92" y1="3" x2="92" y2="19" stroke="#6ee7a8" strokeWidth="1.8" strokeDasharray="2 2" />
          <circle cx="10" cy="15" r="2.5" fill="#4ade80" className="anim-four-ball" />
        </>
      )}

      {/* 5. SIX: elevated smooth stadium arc clearing rope + subtle burst */}
      {kind === 'six' && (
        <>
          <path d="M10 15 Q52 -3 94 7" fill="none" stroke="#4ade80" strokeWidth="1.3" strokeDasharray="3 2" opacity="0.7" />
          <line x1="82" y1="5" x2="82" y2="19" stroke="#86efac" strokeWidth="1.2" strokeDasharray="2 2" opacity="0.6" />
          <circle cx="90" cy="7" r="4.5" fill="none" stroke="#86efac" strokeWidth="1" className="anim-six-burst" />
          <circle cx="10" cy="15" r="2.5" fill="#2dd483" className="anim-six-ball" />
        </>
      )}

      {/* 6. BOWLED / HIT WICKET: low ball smashes stumps & detaches bails */}
      {kind === 'bowled' && (
        <>
          <line x1="6" y1="16" x2="78" y2="16" stroke="#bfa67f" strokeWidth="1.5" opacity="0.4" />
          <line x1="72" y1="16" x2="72" y2="6" stroke="#f3e2be" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="76" y1="16" x2="79" y2="6" stroke="#f3e2be" strokeWidth="1.4" strokeLinecap="round" className="cricket-stump-middle" />
          <line x1="80" y1="16" x2="84" y2="7" stroke="#f3e2be" strokeWidth="1.4" strokeLinecap="round" className="cricket-stump-off" />
          <line x1="72" y1="5" x2="77" y2="3" stroke="#f4b942" strokeWidth="1.3" strokeLinecap="round" className="cricket-bail-left" />
          <line x1="77" y1="3" x2="82" y2="2" stroke="#f4b942" strokeWidth="1.3" strokeLinecap="round" className="cricket-bail-right" />
          <circle cx="12" cy="12" r="2.4" fill="#ef4444" className="anim-single-ball" />
        </>
      )}

      {/* 7. LBW: front pad shield blocks upright intact stumps */}
      {kind === 'lbw' && (
        <>
          <line x1="74" y1="17" x2="74" y2="5" stroke="#f3e2be" strokeWidth="1.2" opacity="0.7" />
          <line x1="78" y1="17" x2="78" y2="5" stroke="#f3e2be" strokeWidth="1.2" opacity="0.7" />
          <line x1="82" y1="17" x2="82" y2="5" stroke="#f3e2be" strokeWidth="1.2" opacity="0.7" />
          <line x1="74" y1="5" x2="82" y2="5" stroke="#f4b942" strokeWidth="1.1" />
          <rect x="61" y="5" width="7" height="12" rx="2" fill="#f4b942" opacity="0.85" className="anim-lbw-shield" />
          <circle cx="14" cy="11" r="2.3" fill="#ef4444" className="anim-single-ball" />
        </>
      )}

      {/* 8. CAUGHT: rising lob settles into curved safe-hands arc (stumps intact) */}
      {kind === 'caught' && (
        <>
          <path d="M70 10 Q78 18 86 10" fill="none" stroke="#fcd34d" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="14" cy="13" r="2.3" fill="#ef4444" className="anim-caught-ball" />
          <line x1="94" y1="16" x2="94" y2="7" stroke="#f3e2be" strokeWidth="1.1" opacity="0.5" />
        </>
      )}

      {/* 9. RUN OUT: flat dart throw from right outfield straight toward crease */}
      {kind === 'runout' && (
        <>
          <line x1="20" y1="17" x2="20" y2="5" stroke="#f4b942" strokeWidth="1.5" />
          <line x1="24" y1="11" x2="86" y2="11" stroke="#fcd34d" strokeWidth="1.1" strokeDasharray="2 2" opacity="0.6" />
          <circle cx="24" cy="11" r="2.4" fill="#ef4444" className="anim-runout-dart" />
        </>
      )}

      {/* 10. WIDE: drifts outside marked tramline */}
      {kind === 'wide' && (
        <>
          <line x1="12" y1="12" x2="88" y2="12" stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 2" opacity="0.55" />
          <circle cx="14" cy="10" r="2.3" fill="#f4b942" className="anim-wide-ball" />
          <text x="82" y="9" fill="#f4b942" fontSize="6" fontFamily="JetBrains Mono, monospace" fontWeight="700">WD</text>
        </>
      )}

      {/* 11. NO BALL: flashing front-foot popping crease line */}
      {kind === 'noball' && (
        <>
          <line x1="34" y1="4" x2="34" y2="19" stroke="#ef4444" strokeWidth="2.4" className="anim-noball-flash" />
          <rect x="38" y="8" width="12" height="6" rx="2" fill="#f4b942" opacity="0.9" />
          <text x="56" y="13" fill="#f4b942" fontSize="6.5" fontFamily="JetBrains Mono, monospace" fontWeight="700">OVERSTEP</text>
        </>
      )}
    </svg>
  );
}

interface CentralDeliveryEventProps {
  event: LiveDeliveryFlash | null;
  scoreChange?: ScoreChangeFlash | null;
  status: MatchStatus;
  statusNote: string;
  connected: boolean;
}

/**
 * Compact horizontal delivery-event badge between Team A and Team B scores.
 * - When genuine delivery events exist: displays 11 distinct delivery animations.
 * - When only score-level updates exist (e.g. SportScore polling): displays an
 *   honest score-change pulse without inventing fake shots or dismissals.
 */
export function CentralDeliveryEvent({
  event,
  scoreChange,
  status,
  statusNote,
  connected,
}: CentralDeliveryEventProps) {
  const [highlighted, setHighlighted] = useState(false);
  const [scoreHighlighted, setScoreHighlighted] = useState(false);

  useEffect(() => {
    if (!event) return;
    setHighlighted(true);
    const ms = event.isWicket || event.isBoundary ? 2500 : 1700;
    const timer = window.setTimeout(() => setHighlighted(false), ms);
    return () => window.clearTimeout(timer);
  }, [event]);

  useEffect(() => {
    if (!scoreChange) return;
    setScoreHighlighted(true);
    const timer = window.setTimeout(() => setScoreHighlighted(false), 2400);
    return () => window.clearTimeout(timer);
  }, [scoreChange]);

  const interrupt = detectMatchStatusInterrupt(statusNote);
  let visual: EventVisual;

  if (interrupt && (!highlighted || !event) && !scoreHighlighted) {
    visual = interrupt;
  } else if (highlighted && event && connected) {
    visual = classifyDelivery(event);
  } else if (scoreHighlighted && scoreChange && connected) {
    visual = {
      label: scoreChange.label,
      sublabel: scoreChange.sublabel,
      tone: scoreChange.kind === 'WICKET' ? 'wicket' : scoreChange.kind === 'RUNS' ? 'score' : 'neutral',
      kind: 'idle',
    };
  } else if (status === 'COMPLETED') {
    visual = { label: 'RESULT', tone: 'neutral', kind: 'idle' };
  } else if (status === 'UPCOMING') {
    visual = { label: 'UPCOMING', tone: 'interruption', kind: 'idle' };
  } else if (!connected) {
    visual = { label: 'RECONNECTING', tone: 'interruption', kind: 'idle' };
  } else if (event) {
    const latest = classifyDelivery(event);
    visual = { label: latest.label, sublabel: `Last · ${event.over}`, tone: 'neutral', kind: 'idle' };
  } else {
    visual = { label: 'LIVE', tone: 'score', kind: 'idle' };
  }

  const styleMap: Record<EventVisual['tone'], string> = {
    neutral: 'bg-[#132238] border-[#253a57] text-[#c3d0e0]',
    score: 'bg-[#0e2a20] border-[#1a6144] text-[#4ade80]',
    four: 'bg-[#0b2f21] border-[#1fb86c] text-[#6ee7a8]',
    six: 'bg-[#0a3825] border-[#2dd483] text-[#86efac]',
    wicket: 'bg-[#2e1e09] border-[#c28212] text-[#fcd34d]',
    extra: 'bg-[#252113] border-[#6b5a22] text-[#fde68a]',
    interruption: 'bg-[#262010] border-[#5d4514] text-[#f4b942]',
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`min-w-[144px] sm:min-w-[164px] px-3 py-1.5 rounded-[6px] border flex flex-col items-center justify-center text-center transition-colors duration-200 ${styleMap[visual.tone]} ${
        highlighted ? 'cricket-event-strip' : ''
      }`}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-[12px] tracking-[0.04em] leading-none whitespace-nowrap">
        {highlighted && event && connected && (
          <span
            className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-[3px] font-mono text-[11px] font-extrabold leading-none ${
              event.isWicket || event.outcome === 'W'
                ? 'bg-[#d99018] text-[#1f1302]'
                : event.outcome === '6'
                  ? 'bg-[#2dd483] text-[#052e16]'
                  : event.outcome === '4'
                    ? 'bg-[#1fb86c] text-[#052e16]'
                    : 'bg-white/15 text-white'
            }`}
          >
            {event.outcome === '0' ? '•' : event.outcome}
          </span>
        )}
        <span>{visual.label}</span>
      </span>

      {highlighted && event && connected && visual.kind !== 'idle' && (
        <DeliveryGraphic kind={visual.kind} id={event.id} />
      )}

      {visual.sublabel && (
        <span className="mt-1 font-mono text-[10px] leading-none opacity-80 whitespace-nowrap">
          {visual.sublabel}
        </span>
      )}
    </div>
  );
}
