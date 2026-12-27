import { Link } from 'react-router-dom';
import { BrandLogo } from '../brand/BrandLogo';

export function SiteFooter() {
  return (
    <footer className="bg-[#0a121d] text-[#c3d0e0] border-t border-[#1d2d44] mt-10">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <BrandLogo compact showTagline />
            <p className="text-[13px] leading-relaxed text-[#95a8c0] max-w-sm">
              International cricket coverage, ball-by-ball commentary, structured
              scorecards, and interactive fan standings built for clarity on every screen.
            </p>
            <p className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#83CFFF]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4B7BFF] shrink-0" />
              <span>Real &amp; simulated coverage ·</span>
              <span>
                Cricket data:{' '}
                <a
                  href="https://sportscore.com/"
                  target="_blank"
                  rel="noopener"
                  className="underline hover:text-white"
                >
                  SportScore
                </a>
              </span>
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white">
              Coverage
            </h3>
            <ul className="space-y-2 text-[13px] text-[#95a8c0]">
              <li>
                <Link to="/live" className="hover:text-white ui-transition">
                  Live Scores
                </Link>
              </li>
              <li>
                <Link to="/match/ind-vs-aus-2026" className="hover:text-white ui-transition">
                  Match Centre
                </Link>
              </li>
              <li>
                <Link to="/matches" className="hover:text-white ui-transition">
                  Schedule & Results
                </Link>
              </li>
              <li>
                <Link to="/predictions" className="hover:text-white ui-transition">
                  Predictions
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white">
              Match Centre
            </h3>
            <ul className="space-y-2 text-[13px] text-[#95a8c0]">
              <li>
                <Link to="/match/ind-vs-aus-2026?tab=scorecard" className="hover:text-white ui-transition">
                  Full Scorecards
                </Link>
              </li>
              <li>
                <Link to="/match/ind-vs-aus-2026?tab=commentary" className="hover:text-white ui-transition">
                  Ball-by-Ball Commentary
                </Link>
              </li>
              <li>
                <Link to="/match/ind-vs-aus-2026?tab=stats" className="hover:text-white ui-transition">
                  Match Statistics
                </Link>
              </li>
              <li>
                <Link to="/leaderboard" className="hover:text-white ui-transition">
                  Fan Leaderboard
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white">
              Platform
            </h3>
            <ul className="space-y-2 text-[13px] text-[#95a8c0]">
              <li>Editorial · editorial@krikbuzz.live</li>
              <li>Engineering · platform@krikbuzz.live</li>
              <li>REST API · Matches & JWT Auth Foundation</li>
              <li>
                <Link to="/auth" className="text-[#2dd483] hover:underline">
                  Sign In / Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#18273c] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px] text-[#788da8]">
          <p>© {new Date().getFullYear()} Krikbuzz Live. Original cricket technology platform.</p>
          <p>Demonstration fixture figures are simulated and are not live official feeds.</p>
        </div>
      </div>
    </footer>
  );
}
