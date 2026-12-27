import type { BallOutcome } from '../../types/cricket';

interface BallChipProps {
  outcome: BallOutcome;
  size?: 'sm' | 'md';
  onDark?: boolean;
}

export function BallChip({ outcome, size = 'md', onDark = false }: BallChipProps) {
  const dim = size === 'sm' ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-[12px]';

  let styles = onDark
    ? 'bg-[#17263d] border-[#283e5c] text-[#f2f4f7]'
    : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#0f1722]';

  if (outcome === 'W') {
    styles = onDark
      ? 'bg-[#e3a21a] border-[#f4bc46] text-[#0a121d] font-bold'
      : 'bg-[#b87508] border-[#996105] text-white font-bold';
  } else if (outcome === '6') {
    styles = onDark
      ? 'bg-[#16a35e] border-[#2dd483] text-[#061810] font-bold'
      : 'bg-[#0f8a4f] border-[#0c7542] text-white font-bold';
  } else if (outcome === '4') {
    styles = onDark
      ? 'bg-[#0d2f22] border-[#1fb86c] text-[#2dd483] font-bold'
      : 'bg-[#e8f6ef] border-[#0f8a4f] text-[#0c7542] font-bold';
  } else if (outcome === '0') {
    styles = onDark
      ? 'bg-[#101c2d] border-[#20324a] text-[#6d829c]'
      : 'bg-white border-[#e2e8f0] text-[#94a3b8]';
  } else if (outcome === 'Wd' || outcome === 'Nb' || outcome === 'Lb') {
    styles = onDark
      ? 'bg-[#2f2209] border-[#614716] text-[#f4b942] text-[10px]'
      : 'bg-[#fef6e7] border-[#e7be70] text-[#9b6206] text-[10px]';
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-[3px] border font-mono num-tabular font-semibold ${dim} ${styles}`}
      title={outcome === 'W' ? 'Wicket' : outcome === '0' ? 'Dot ball' : `${outcome}`}
    >
      {outcome === '0' ? '•' : outcome}
    </span>
  );
}
