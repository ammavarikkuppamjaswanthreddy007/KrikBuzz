interface PlayerAvatarProps {
  name: string;
  teamCode?: string;
  role?: string;
  size?: 'sm' | 'md' | 'lg';
}

const TEAM_COLORS: Record<string, { bg: string; primary: string; accent: string }> = {
  IND: { bg: '#0c355c', primary: '#1d72d8', accent: '#ff9933' },
  AUS: { bg: '#114732', primary: '#15803d', accent: '#facc15' },
  ENG: { bg: '#1b283b', primary: '#c81e2c', accent: '#f8fafc' },
  RSA: { bg: '#064e3b', primary: '#158f55', accent: '#facc15' },
  SA: { bg: '#064e3b', primary: '#158f55', accent: '#facc15' },
  NZ: { bg: '#0f172a', primary: '#334155', accent: '#e2e8f0' },
  PAK: { bg: '#064e3b', primary: '#047857', accent: '#f8fafc' },
  SL: { bg: '#172554', primary: '#1d4ed8', accent: '#facc15' },
  BAN: { bg: '#064e3b', primary: '#047857', accent: '#dc2626' },
  WI: { bg: '#581c2b', primary: '#7f1d2d', accent: '#fbbf24' },
  AFG: { bg: '#172554', primary: '#1e40af', accent: '#dc2626' },
  MI: { bg: '#0b2f5c', primary: '#1d4ed8', accent: '#facc15' },
  CSK: { bg: '#78500b', primary: '#ca8a04', accent: '#1d4ed8' },
  RCB: { bg: '#5c141c', primary: '#b91c1c', accent: '#facc15' },
  KKR: { bg: '#2e1a47', primary: '#6d28d9', accent: '#facc15' },
};

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

type RoleKind = 'bat' | 'bowl' | 'wk' | 'all';

function detectRoleKind(role?: string, name?: string): RoleKind {
  const combined = `${role ?? ''} ${name ?? ''}`.toLowerCase();
  if (combined.includes('wicket') || combined.includes('(wk)')) return 'wk';
  if (combined.includes('all-round') || combined.includes('all round')) return 'all';
  if (combined.includes('bowl') || combined.includes('pace') || combined.includes('spin')) return 'bowl';
  return 'bat';
}

/**
 * Role-aware illustrated cricket sticker avatar.
 * - Distinct motifs per player hash + cricket role emblem (bat / ball / gloves / dual).
 * - Never uses photorealistic faces or unofficial real-player photographs.
 */
export function PlayerAvatar({ name, teamCode = 'IND', role, size = 'lg' }: PlayerAvatarProps) {
  const clean = name.replace(/\([^)]*\)/g, '').trim();
  const palette = TEAM_COLORS[teamCode.toUpperCase()] ?? {
    bg: '#16243a',
    primary: '#0f8a4f',
    accent: '#f4b942',
  };
  const initials = clean
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const variant = hashName(clean) % 4;
  const roleKind = detectRoleKind(role, name);
  const dim =
    size === 'lg' ? 'w-20 h-20' : size === 'md' ? 'w-12 h-12' : 'w-9 h-9';

  return (
    <div
      className={`${dim} rounded-full shrink-0 border-2 border-white/90 shadow-[0_2px_8px_rgba(15,23,34,0.18)] overflow-hidden`}
      aria-label={`${clean} avatar`}
    >
      <svg viewBox="0 0 80 80" className="w-full h-full block">
        <rect width="80" height="80" fill={palette.bg} />

        {/* Deterministic geometric sticker background */}
        {variant === 0 && (
          <circle cx="64" cy="16" r="20" fill={palette.accent} opacity="0.18" />
        )}
        {variant === 1 && (
          <rect x="-10" y="10" width="100" height="14" transform="rotate(-22 40 40)" fill={palette.accent} opacity="0.15" />
        )}
        {variant === 2 && (
          <polygon points="0,0 42,0 0,42" fill={palette.accent} opacity="0.16" />
        )}
        {variant === 3 && (
          <circle cx="40" cy="40" r="35" fill="none" stroke={palette.accent} strokeWidth="2.4" strokeDasharray="5 5" opacity="0.3" />
        )}

        {/* Role-specific cricket emblem (top center) */}
        {roleKind === 'bowl' && (
          <g transform="translate(40, 21)">
            <circle r="11" fill="#b91c1c" stroke="#f8fafc" strokeWidth="1.5" />
            <path d="M-8 -5 Q0 0 8 -5" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="2 1.5" />
            <path d="M-8 5 Q0 0 8 5" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="2 1.5" />
          </g>
        )}
        {roleKind === 'bat' && (
          <g transform="translate(40, 20) rotate(-25)">
            <rect x="-3.5" y="-12" width="7" height="16" rx="1.8" fill="#f3d9b1" stroke="#78350f" strokeWidth="1.2" />
            <rect x="-1.6" y="4" width="3.2" height="8" rx="1" fill="#1e293b" />
          </g>
        )}
        {roleKind === 'wk' && (
          <g transform="translate(40, 21)">
            <rect x="-11" y="-8" width="9" height="15" rx="3.5" fill={palette.accent} stroke="#f8fafc" strokeWidth="1.2" />
            <rect x="2" y="-8" width="9" height="15" rx="3.5" fill={palette.accent} stroke="#f8fafc" strokeWidth="1.2" />
            <circle cx="-6.5" cy="1" r="2" fill={palette.bg} opacity="0.45" />
            <circle cx="6.5" cy="1" r="2" fill={palette.bg} opacity="0.45" />
          </g>
        )}
        {roleKind === 'all' && (
          <g transform="translate(40, 20)">
            <g transform="rotate(-28)">
              <rect x="-3" y="-10" width="6" height="13" rx="1.5" fill="#f3d9b1" stroke="#78350f" strokeWidth="1.1" />
              <rect x="-1.3" y="3" width="2.6" height="6" rx="0.8" fill="#0f172a" />
            </g>
            <circle cx="8" cy="2" r="6" fill="#dc2626" stroke="#f8fafc" strokeWidth="1.2" />
          </g>
        )}

        {/* Jersey shoulders */}
        <path d="M10 80 Q40 46 70 80 Z" fill={palette.primary} />
        <path d="M25 62 L40 74 L55 62" fill="none" stroke={palette.accent} strokeWidth="2.5" strokeLinecap="round" />

        {/* Crisp initials badge */}
        <rect x="19" y="36" width="42" height="20" rx="10" fill="#0f1722" opacity="0.82" stroke={palette.accent} strokeWidth="1.4" />
        <text
          x="40"
          y="50.5"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="12.5"
          fontWeight="800"
          fontFamily="Inter, system-ui, sans-serif"
          letterSpacing="0.06em"
        >
          {initials}
        </text>
      </svg>
    </div>
  );
}
