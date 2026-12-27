import { Outlet } from 'react-router-dom';
import { CricketBallCursor } from '../common/CricketBallCursor';
import { FloatingAiAssistant } from '../common/FloatingAiAssistant';
import { RouteProgressLoader } from '../common/PageLoader';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

export function AppLayout() {
  return (
    <div
      className="relative min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--rb-bg)', color: 'var(--rb-text)' }}
    >
      {/* Single shared fixed neon "7" background watermark (Dark Mode only — hidden in Light Mode) */}
      <div className="kbz-fixed-seven-layer" aria-hidden="true">
        <span className="kbz-fixed-seven-glyph">7</span>
      </div>

      <SiteHeader />
      <RouteProgressLoader />
      <main className="relative z-10 flex-1">
        <Outlet />
      </main>
      <div className="relative z-10">
        <SiteFooter />
      </div>
      <FloatingAiAssistant />
      <CricketBallCursor />
    </div>
  );
}
