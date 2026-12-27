interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
}

/**
 * KRIKBUZZ LIVE wordmark paired with a minimal geometric
 * three-stump cricket emblem using the unified broadcast palette.
 */
export function BrandLogo({ compact = false, showTagline = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 26 : 30}
        height={compact ? 26 : 30}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="6"
          fill="#101725"
          stroke="#4B7BFF"
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <rect x="9.5" y="10" width="2.2" height="14" rx="0.6" fill="#F3F5F8" />
        <rect x="14.9" y="10" width="2.2" height="14" rx="0.6" fill="#4B7BFF" />
        <rect x="20.3" y="10" width="2.2" height="14" rx="0.6" fill="#F3F5F8" />
        <rect x="8.8" y="8" width="14.4" height="1.6" rx="0.5" fill="#83CFFF" />
        <path
          d="M5 24.5C9.5 22.8 22.5 22.8 27 24.5"
          stroke="#83CFFF"
          strokeOpacity="0.55"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>

      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-heading font-extrabold tracking-[0.07em] text-[#F3F5F8] uppercase ${
              compact ? 'text-[23px]' : 'text-[27px]'
            }`}
          >
            KRIKBUZZ
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[3px] bg-[#F05260]/15 border border-[#F05260]/50 text-[10px] font-bold tracking-[0.12em] text-[#F05260] uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F05260] animate-live-dot" />
            LIVE
          </span>
        </div>
        {showTagline && (
          <span className="mt-1 text-[10px] tracking-[0.08em] text-[#A5AFBD] uppercase">
            Every Ball. Every Moment. Every Fan.
          </span>
        )}
      </div>
    </div>
  );
}
