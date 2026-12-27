import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Info, Loader2, Lock, LogOut } from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/authService';

interface AuthPageProps {
  initialMode?: 'signin' | 'signup';
}

export function AuthPage({ initialMode = 'signin' }: AuthPageProps) {
  const navigate = useNavigate();
  const { isAuthenticated, user, setSession, logout } = useAuth();
  const isSignup = initialMode === 'signup';

  const [name, setName] = useState('');
  const [favoriteTeamCode, setFavoriteTeamCode] = useState('IND');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const session = isSignup
        ? await authService.signup({ name, email, password, favoriteTeamCode })
        : await authService.login({ email, password });

      setSession(session);
      setSuccessMsg(
        isSignup
          ? `Account created! Welcome, ${session.user.name}.`
          : `Welcome back, ${session.user.name}.`
      );
      setPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to complete authentication request.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (isAuthenticated && user) {
    return (
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12 sm:py-16 flex justify-center">
        <div className="w-full max-w-md glass-light rounded-[6px] overflow-hidden">
          <div className="bg-[#0f1a2b] px-6 py-5">
            <BrandLogo compact />
          </div>
          <div className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0f8a4f]">
                <CheckCircle2 className="w-4 h-4" />
                Signed in · Role: {user.role}
              </div>
              <h1 className="text-[24px] font-bold text-[#0f1722]">{user.name}</h1>
              <p className="text-[13px] font-mono text-[#64748b]">
                @{user.handle} · {user.email}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center font-mono num-tabular">
              <div className="p-2.5 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
                <div className="text-[10px] text-[#64748b] uppercase">Team</div>
                <div className="mt-0.5 text-[14px] font-bold text-[#0f1722]">
                  {user.favoriteTeamCode}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
                <div className="text-[10px] text-[#64748b] uppercase">Points</div>
                <div className="mt-0.5 text-[14px] font-bold text-[#0f8a4f]">
                  {user.points.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-[3px] bg-[#f8fafc] border border-[#e2e8f0]">
                <div className="text-[10px] text-[#64748b] uppercase">Accuracy</div>
                <div className="mt-0.5 text-[14px] font-bold text-[#0f1722]">
                  {user.accuracy.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="p-3 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-start gap-2.5 text-[12px] text-[#0c7542]">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Your profile, predictions, cheers, and chat messages are saved to your account.
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/predictions')}
                className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[13px] font-semibold ui-transition"
              >
                Go to Predictions
              </button>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[3px] bg-white hover:bg-[#f8fafc] border border-[#cbd5e1] text-[#0f1722] text-[13px] font-medium ui-transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12 sm:py-16 flex justify-center">
      <div className="w-full max-w-md glass-light rounded-[6px] overflow-hidden">
        <div className="bg-[#0f1a2b] px-6 sm:px-8 py-5 space-y-2">
          <BrandLogo compact />
          <p className="text-[12px] text-[#9cb0c9]">
            Secure sign-in for predictions, fan cheering, and live matchday chat.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.015em] text-[#0f1722]">
              {isSignup ? 'Create a fan account' : 'Sign in to Krikbuzz Live'}
            </h1>
            <p className="mt-1 text-[13px] text-[#64748b]">
              {isSignup
                ? 'Save match predictions, post in Fan Chat, and climb the leaderboard.'
                : 'Access your saved predictions, role, and leaderboard profile.'}
            </p>
          </div>

          <div className="flex items-center gap-6 border-b border-[#e2e8f0] text-[13px]">
            <Link
              to="/login"
              className={`pb-2.5 font-semibold border-b-[3px] -mb-[1px] ui-transition ${
                !isSignup
                  ? 'border-[#0f8a4f] text-[#0f1722]'
                  : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
              }`}
            >
              Log In
            </Link>
            <Link
              to="/signup"
              className={`pb-2.5 font-semibold border-b-[3px] -mb-[1px] ui-transition ${
                isSignup
                  ? 'border-[#0f8a4f] text-[#0f1722]'
                  : 'border-transparent text-[#64748b] hover:text-[#0f1722]'
              }`}
            >
              Sign Up
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignup && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-[12px] font-semibold text-[#334155]">
                    Display Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your display name"
                    className="w-full px-3 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-team" className="block text-[12px] font-semibold text-[#334155]">
                    Favorite Team
                  </label>
                  <select
                    id="auth-team"
                    value={favoriteTeamCode}
                    onChange={(e) => setFavoriteTeamCode(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] focus:outline-none ui-transition"
                  >
                    <option value="IND">IND — India</option>
                    <option value="AUS">AUS — Australia</option>
                    <option value="ENG">ENG — England</option>
                    <option value="RSA">RSA — South Africa</option>
                    <option value="NZ">NZ — New Zealand</option>
                    <option value="PAK">PAK — Pakistan</option>
                    <option value="SL">SL — Sri Lanka</option>
                    <option value="BAN">BAN — Bangladesh</option>
                    <option value="WI">WI — West Indies</option>
                    <option value="AFG">AFG — Afghanistan</option>
                  </select>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-[12px] font-semibold text-[#334155]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@krikbuzz.live"
                className="w-full px-3 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-password" className="block text-[12px] font-semibold text-[#334155]">
                  Password
                </label>
                {!isSignup && (
                  <Link
                    to="/forgot-password"
                    className="text-[12px] font-semibold text-[#0f8a4f] hover:underline ui-transition"
                  >
                    Forgot Password?
                  </Link>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={isSignup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignup ? 'At least 8 characters' : '••••••••'}
                className="w-full px-3 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-60 disabled:cursor-not-allowed text-white text-[13px] font-semibold ui-transition"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              {submitting ? 'Authenticating...' : isSignup ? 'Create Account' : 'Log In'}
            </button>
          </form>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] flex items-start gap-2.5 text-[12px] text-[#991b1b]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-start gap-2.5 text-[12px] text-[#0c7542]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="pt-4 border-t border-[#eef2f6] flex items-center justify-between text-[12px]">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[#475569] hover:text-[#0f1722] font-medium ui-transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Home
            </Link>
            <span className="font-mono text-[10px] font-semibold text-[#0f8a4f] uppercase">
              Secure Auth
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
