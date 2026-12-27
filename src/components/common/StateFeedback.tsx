import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

interface BackendNoticeBannerProps {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}

/**
 * Honest inline status banner shown when the Express API cannot be reached
 * and the UI falls back to clearly labelled local DEMO fixtures.
 */
export function BackendNoticeBanner({
  message,
  onRetry,
  compact = false,
}: BackendNoticeBannerProps) {
  return (
    <div
      role="status"
      className={`bg-[#fef6e7] border border-[#f2d49b] rounded-[4px] flex flex-wrap items-center justify-between gap-3 ${
        compact ? 'px-3 py-2 text-[12px]' : 'px-4 py-2.5 text-[13px]'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2 text-[#8a5504] min-w-0">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#b87508]" />
        <span className="leading-snug">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] bg-white hover:bg-[#fdf2dc] border border-[#e7be70] text-[11px] font-semibold text-[#8a5504] ui-transition shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          Retry API
        </button>
      )}
    </div>
  );
}

export function MatchCardSkeleton() {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-5 space-y-4 animate-skeleton">
      <div className="flex items-center justify-between">
        <div className="h-3 w-24 bg-[#e2e8f0] rounded-[2px]" />
        <div className="h-3 w-12 bg-[#e2e8f0] rounded-[2px]" />
      </div>
      <div className="h-2.5 w-44 bg-[#eef2f6] rounded-[2px]" />
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-[#e2e8f0] rounded-[3px]" />
            <div className="h-3.5 w-24 bg-[#e2e8f0] rounded-[2px]" />
          </div>
          <div className="h-5 w-16 bg-[#e2e8f0] rounded-[2px]" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-[#e2e8f0] rounded-[3px]" />
            <div className="h-3.5 w-28 bg-[#e2e8f0] rounded-[2px]" />
          </div>
          <div className="h-5 w-16 bg-[#e2e8f0] rounded-[2px]" />
        </div>
      </div>
      <div className="pt-3 border-t border-[#e2e8f0]">
        <div className="h-3 w-36 bg-[#eef2f6] rounded-[2px]" />
      </div>
    </div>
  );
}

export function HeroMatchSkeleton() {
  return (
    <div className="bg-[#0f1a2b] border-b border-[#1c2c44]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-10 space-y-6 animate-skeleton">
        <div className="h-4 w-72 bg-[#1c2c44] rounded-[2px]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-14 w-full bg-[#16243a] rounded-[3px]" />
            <div className="h-12 w-full bg-[#16243a] rounded-[3px]" />
            <div className="h-8 w-3/4 bg-[#1c2c44] rounded-[3px]" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="h-24 w-full bg-[#16243a] rounded-[3px]" />
            <div className="h-16 w-full bg-[#16243a] rounded-[3px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function EmptyStatePanel({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-[4px] p-12 text-center space-y-2.5 shadow-[0_1px_2px_rgba(15,23,34,0.04)]">
      <Inbox className="w-6 h-6 text-[#94a3b8] mx-auto" />
      <p className="text-[15px] font-semibold text-[#0f1722]">{title}</p>
      <p className="text-[13px] text-[#64748b] max-w-md mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 inline-flex px-4 py-2 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[13px] font-semibold ui-transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
