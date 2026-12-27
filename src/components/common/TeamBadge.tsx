import { useState } from 'react';
import type { TeamInfo } from '../../types/cricket';

interface TeamBadgeProps {
  team: TeamInfo;
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<TeamBadgeProps['size']>, string> = {
  sm: 'w-7 h-5 rounded-[2px]',
  md: 'w-9 h-6 rounded-[3px]',
  lg: 'w-12 h-8 rounded-[3px]',
};

/**
 * Clean, zero-dependency inline SVG country flags for international cricket teams.
 * Franchise teams fall back to a crisp styled monogram badge.
 */
function CountryFlagSvg({ code }: { code: string }) {
  switch (code.toUpperCase()) {
    case 'IND':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="8" fill="#FF9933" />
          <rect y="8" width="36" height="8" fill="#FFFFFF" />
          <rect y="16" width="36" height="8" fill="#138808" />
          <circle cx="18" cy="12" r="2.8" fill="none" stroke="#000080" strokeWidth="0.9" />
          <circle cx="18" cy="12" r="0.7" fill="#000080" />
        </svg>
      );
    case 'AUS':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#002B7F" />
          {/* Simplified Union Jack canton */}
          <rect width="18" height="12" fill="#012169" />
          <path d="M0 0L18 12M18 0L0 12" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M9 0V12M0 6H18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M9 0V12M0 6H18" stroke="#C8102E" strokeWidth="1.8" />
          {/* Commonwealth Star & Southern Cross */}
          <circle cx="9" cy="17.5" r="2.1" fill="#FFFFFF" />
          <circle cx="27" cy="6" r="1.2" fill="#FFFFFF" />
          <circle cx="24" cy="10.5" r="1.2" fill="#FFFFFF" />
          <circle cx="30" cy="10" r="1.2" fill="#FFFFFF" />
          <circle cx="27.5" cy="17.5" r="1.3" fill="#FFFFFF" />
          <circle cx="29.5" cy="13.8" r="0.75" fill="#FFFFFF" />
        </svg>
      );
    case 'ENG':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#FFFFFF" />
          <rect x="15" width="6" height="24" fill="#CE1124" />
          <rect y="9" width="36" height="6" fill="#CE1124" />
        </svg>
      );
    case 'RSA':
    case 'SA':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="12" fill="#E03C31" />
          <rect y="12" width="36" height="12" fill="#001489" />
          <path d="M0 0L16 12L0 24" fill="#007749" stroke="#FFFFFF" strokeWidth="2.2" />
          <rect x="14" y="10" width="22" height="4" fill="#007749" />
          <path d="M0 3.2L11.5 12L0 20.8Z" fill="#000000" stroke="#FFB81C" strokeWidth="1.6" />
        </svg>
      );
    case 'NZ':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#00247D" />
          <rect width="18" height="12" fill="#012169" />
          <path d="M0 0L18 12M18 0L0 12" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M9 0V12M0 6H18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M9 0V12M0 6H18" stroke="#C8102E" strokeWidth="1.8" />
          <circle cx="27" cy="6" r="1.4" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
          <circle cx="23.5" cy="11" r="1.3" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
          <circle cx="30" cy="10.2" r="1.2" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
          <circle cx="27" cy="18" r="1.5" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.6" />
        </svg>
      );
    case 'PAK':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#01411C" />
          <rect width="9" height="24" fill="#FFFFFF" />
          <circle cx="23" cy="12" r="5.5" fill="#FFFFFF" />
          <circle cx="25" cy="10.8" r="4.6" fill="#01411C" />
          <polygon points="26,7.5 26.8,9.8 29,9.8 27.2,11.1 27.9,13.3 26,12 24.1,13.3 24.8,11.1 23,9.8 25.2,9.8" fill="#FFFFFF" />
        </svg>
      );
    case 'SL':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#FFBE29" />
          <rect x="2" y="2" width="6" height="20" fill="#00534E" />
          <rect x="8" y="2" width="6" height="20" fill="#EB7400" />
          <rect x="16" y="2" width="18" height="20" fill="#8D153A" />
          <rect x="22" y="8" width="6" height="8" rx="1" fill="#FFBE29" />
        </svg>
      );
    case 'BAN':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#006A4E" />
          <circle cx="16.5" cy="12" r="5.8" fill="#F42A41" />
        </svg>
      );
    case 'WI':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="36" height="24" fill="#7B1D2C" />
          <rect y="18" width="36" height="6" fill="#F2B705" />
          <circle cx="18" cy="11" r="4.5" fill="#F2B705" opacity="0.9" />
          <rect x="17" y="7" width="2" height="8" fill="#7B1D2C" />
        </svg>
      );
    case 'AFG':
      return (
        <svg viewBox="0 0 36 24" className="w-full h-full block" aria-hidden="true">
          <rect width="12" height="24" fill="#000000" />
          <rect x="12" width="12" height="24" fill="#BF0000" />
          <rect x="24" width="12" height="24" fill="#009900" />
          <circle cx="18" cy="12" r="3.2" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
        </svg>
      );
    default:
      return null;
  }
}

const INTERNATIONAL_CODES = new Set([
  'IND',
  'AUS',
  'ENG',
  'RSA',
  'SA',
  'NZ',
  'PAK',
  'SL',
  'BAN',
  'WI',
  'AFG',
]);

export function TeamBadge({ team, size = 'md', onDark = false }: TeamBadgeProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const isInternational = INTERNATIONAL_CODES.has(team.code.toUpperCase());

  if (!isInternational && team.logoUrl && !logoFailed) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-white p-[1px] border ${
          onDark ? 'border-white/25' : 'border-[#cbd5e1]'
        } ${SIZE_CLASSES[size]}`}
        title={team.name}
        aria-label={team.name}
      >
        <img
          src={team.logoUrl}
          alt={team.name}
          loading="lazy"
          className="w-full h-full object-contain"
          onError={() => setLogoFailed(true)}
        />
      </span>
    );
  }

  if (isInternational) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.2)] border ${
          onDark ? 'border-white/25' : 'border-[#cbd5e1]'
        } ${SIZE_CLASSES[size]}`}
        title={team.name}
        aria-label={`${team.name} flag`}
      >
        <CountryFlagSvg code={team.code} />
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden font-display font-bold text-[11px] tracking-[0.06em] uppercase select-none border ${
        onDark
          ? 'bg-[#16243a] border-[#283d5b] text-white'
          : 'bg-[#f1f5f9] border-[#cbd5e1] text-[#0f1722]'
      } ${SIZE_CLASSES[size]}`}
      aria-label={team.name}
    >
      <span
        className="absolute left-0 top-0 bottom-0 w-[3px]"
        style={{ backgroundColor: team.accentHex }}
        aria-hidden="true"
      />
      <span className="pl-[3px]">{team.code.slice(0, 3)}</span>
    </span>
  );
}
