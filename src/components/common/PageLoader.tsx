import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Compact, subtle cricket-ball route transition indicator.
 * Shows briefly during route navigation without blocking or delaying loaded pages.
 * Automatically disabled when `prefers-reduced-motion` is enabled.
 */
export function RouteProgressLoader() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 320);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-16 left-0 right-0 z-40 pointer-events-none flex justify-center"
    >
      <div className="h-[2px] w-full bg-[#0f8a4f]/20 overflow-hidden">
        <div className="h-full w-1/3 bg-[#16a35e] page-loader-bar" />
      </div>
    </div>
  );
}

/**
 * Reusable inline cricket-ball loading spinner for actual data-fetching states.
 */
export function CricketBallLoader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#475569]">
      <svg
        viewBox="0 0 32 32"
        className="w-7 h-7 cricket-ball-spin"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13" fill="#b91c1c" />
        <circle cx="12" cy="11" r="4" fill="#ef4444" opacity="0.45" />
        <path
          d="M6.5 21.5 Q16 11 25.5 14"
          fill="none"
          stroke="#f8fafc"
          strokeWidth="1.6"
          strokeDasharray="2.5 2"
        />
      </svg>
      <span className="text-[13px] font-medium">{label}</span>
    </div>
  );
}
