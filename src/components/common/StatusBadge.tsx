import type { MatchFormat, MatchStatus } from '../../types/cricket';

interface StatusBadgeProps {
  status: MatchStatus;
  minimal?: boolean;
  onDark?: boolean;
}

export function StatusBadge({ status, minimal = false, onDark = false }: StatusBadgeProps) {
  if (status === 'LIVE') {
    if (minimal) {
      return (
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase"
          style={{ color: onDark ? '#F05260' : 'var(--rb-live)' }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-live-dot"
            style={{ backgroundColor: onDark ? '#F05260' : 'var(--rb-live)' }}
          />
          Live
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[10px] font-bold tracking-[0.08em] uppercase border animate-live-glow"
        style={{
          backgroundColor: onDark ? 'rgba(240, 82, 96, 0.16)' : 'var(--rb-live-bg)',
          borderColor: onDark ? 'rgba(240, 82, 96, 0.5)' : 'var(--rb-live-border)',
          color: onDark ? '#F05260' : 'var(--rb-live)',
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full animate-live-dot"
          style={{ backgroundColor: onDark ? '#F05260' : 'var(--rb-live)' }}
        />
        Live
      </span>
    );
  }
  if (status === 'UPCOMING') {
    if (minimal) {
      return (
        <span
          className="text-[11px] font-semibold tracking-[0.05em] uppercase"
          style={{ color: onDark ? '#83CFFF' : 'var(--rb-accent-2)' }}
        >
          Upcoming
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-bold tracking-[0.08em] uppercase border"
        style={{
          backgroundColor: onDark ? 'rgba(131, 207, 255, 0.12)' : 'var(--rb-accent-soft)',
          borderColor: onDark ? 'rgba(131, 207, 255, 0.35)' : 'var(--rb-accent-border)',
          color: onDark ? '#83CFFF' : 'var(--rb-accent)',
        }}
      >
        Upcoming
      </span>
    );
  }
  if (minimal) {
    return (
      <span
        className={`text-[11px] font-medium tracking-[0.05em] uppercase ${
          onDark ? 'text-[#9cb0c9]' : 'text-[#64748b]'
        }`}
      >
        Result
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[3px] text-[10px] font-semibold tracking-[0.08em] uppercase ${
        onDark
          ? 'bg-[#1a2940] border border-[#2c405d] text-[#c7d4e4]'
          : 'bg-[#eef2f6] border border-[#d6dde6] text-[#475569]'
      }`}
    >
      Result
    </span>
  );
}

export function FormatTag({ format, onDark = false }: { format: MatchFormat; onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-[1px] rounded-[2px] text-[10px] font-mono font-semibold tracking-[0.04em] uppercase ${
        onDark
          ? 'bg-[#1a2a42] text-[#b4c4d8]'
          : 'bg-[#eef2f6] text-[#475569]'
      }`}
    >
      {format}
    </span>
  );
}
