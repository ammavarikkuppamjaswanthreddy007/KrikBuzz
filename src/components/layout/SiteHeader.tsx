import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Flame, LogOut, Menu, Moon, Sun, User, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandLogo } from '../brand/BrandLogo';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Matches', to: '/matches' },
  { label: 'Players', to: '/players' },
  { label: 'Series', to: '/series' },
  { label: 'Rankings', to: '/rankings' },
  { label: 'Top Stories', to: '/news' },
  { label: 'Predictions', to: '/predictions' },
  { label: 'Leaderboard', to: '/leaderboard' },
];

export function SiteHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : 'light';
    }
    return 'light';
  });
  const { isAuthenticated, user, logout } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('krikbuzz-theme', next);
      } catch {
        // ignore storage failures
      }
      return next;
    });
  };

  function isNavItemActive(to: string): boolean {
    if (to === '/') return pathname === '/';
    if (to === '/matches') {
      return (
        pathname.startsWith('/matches') ||
        pathname.startsWith('/match') ||
        pathname === '/live'
      );
    }
    return pathname === to || pathname.startsWith(`${to}/`);
  }

  return (
    <header className="sticky top-0 z-50 glass-nav border-b border-[#1f314a]/80 shadow-[0_2px_12px_rgba(10,18,29,0.2)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 xl:gap-6 min-w-0">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="shrink-0 focus:outline-none"
          >
            <BrandLogo compact />
          </Link>

          {/* Desktop navigation (collapses cleanly to drawer below lg so items never overlap) */}
          <nav
            className="hidden lg:flex items-stretch h-16"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={`relative inline-flex items-center px-2.5 xl:px-3 text-[13px] font-medium ui-transition whitespace-nowrap ${
                    active ? 'text-white font-semibold' : 'text-[#b4c4d8] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-2.5 right-2.5 bottom-0 h-[3px] bg-[#1fb86c]" />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Right user controls & Royal theme switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Royal Platinum (Light)' : 'Royal Black (Dark)'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-[5px] bg-[#171F2C] hover:bg-[#202B3A] border border-[#2B3543] hover:border-[#4B7BFF]/60 text-[#83CFFF] ui-transition"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {isAuthenticated && user ? (
            <div className="hidden lg:flex items-center gap-2">
              {user.streak > 0 && (
                <Link
                  to="/predictions"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] bg-[#2a200b] border border-[#5d4514] text-[11px] font-mono font-semibold text-[#f4b942]"
                  title="Consecutive correct prediction streak"
                >
                  <Flame className="w-3 h-3" />
                  {user.streak}W
                </Link>
              )}
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] font-medium text-white bg-[#172840] hover:bg-[#203654] border border-[#283f5e] rounded-[3px] ui-transition"
              >
                <User className="w-3.5 h-3.5 text-[#2dd483]" />
                <span className="max-w-[100px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center justify-center w-8 h-8 rounded-[3px] text-[#b4c4d8] hover:text-white hover:bg-[#1a2c46] ui-transition"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-1.5">
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `inline-flex items-center px-2.5 py-1.5 rounded-[3px] text-[13px] font-medium whitespace-nowrap ui-transition ${
                    isActive
                      ? 'bg-[#1a2c46] text-white'
                      : 'text-[#cbd5e1] hover:text-white hover:bg-[#1a2c46]'
                  }`
                }
              >
                Login
              </NavLink>
              <NavLink
                to="/signup"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#16a35e] hover:bg-[#1bb86b] text-white text-[13px] font-semibold whitespace-nowrap ui-transition"
              >
                <User className="w-3.5 h-3.5" />
                Sign Up
              </NavLink>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-[3px] hover:bg-[#1a2c46] text-white ui-transition"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tablet & Mobile navigation drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#1f314a] bg-[#0c1626] max-h-[calc(100vh-4rem)] overflow-y-auto">
          <nav
            className="max-w-[1360px] mx-auto px-4 py-2 divide-y divide-[#18273e]"
            aria-label="Mobile navigation"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-2 py-3 text-[15px] font-medium ui-transition ${
                    active ? 'text-[#2dd483] font-semibold' : 'text-[#cad6e5] hover:text-white'
                  }`}
                >
                  {item.label}
                </NavLink>
              );
            })}
            <div className="py-3.5 px-2 flex flex-wrap items-center justify-between gap-3">
              {isAuthenticated && user ? (
                <div className="flex items-center gap-3 w-full justify-between">
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-white truncate"
                  >
                    <User className="w-4 h-4 text-[#2dd483]" />
                    {user.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-[#1a2b45] text-white text-[13px] font-medium"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 text-center px-3 py-2 rounded-[3px] bg-[#1a2b45] text-white text-[14px] font-medium"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[3px] bg-[#16a35e] hover:bg-[#1bb86b] text-white text-[14px] font-semibold ui-transition"
                  >
                    <User className="w-4 h-4" />
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
