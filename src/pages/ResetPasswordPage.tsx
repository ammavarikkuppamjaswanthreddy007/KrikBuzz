import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { authService } from '../services/authService';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [checkingToken, setCheckingToken] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setTokenValid(false);
      setTokenError('Invalid or missing password reset link. Please request a new reset email.');
      setCheckingToken(false);
      return;
    }

    setCheckingToken(true);
    setTokenError(null);
    authService
      .validateResetToken(token)
      .then(() => {
        if (!cancelled) {
          setTokenValid(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setTokenValid(false);
          setTokenError(
            err instanceof Error
              ? err.message
              : 'This password reset link is invalid, expired, or has already been used.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingToken(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8 || newPassword.length > 128) {
      setErrorMsg('Password must be between 8 and 128 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter both fields.');
      return;
    }

    setSubmitting(true);
    try {
      await authService.resetPassword({
        token,
        password: newPassword,
        confirmPassword,
      });
      setResetSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reset your password. Please request a new reset link.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-12 sm:py-16 flex justify-center">
      <div className="w-full max-w-md glass-light rounded-[6px] overflow-hidden">
        <div className="bg-[#0f1a2b] px-6 sm:px-8 py-5 space-y-2">
          <BrandLogo compact />
          <p className="text-[12px] text-[#9cb0c9]">
            Set a new password for your Krikbuzz Live account.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-[24px] font-bold tracking-[0.015em] text-[#0f1722]">
              Reset Your Password
            </h1>
            {!resetSuccess && tokenValid && (
              <p className="mt-1.5 text-[13px] text-[#64748b]">
                Choose a strong password of at least 8 characters.
              </p>
            )}
          </div>

          {checkingToken ? (
            <div className="py-6 flex items-center justify-center gap-2 text-[13px] text-[#64748b]">
              <Loader2 className="w-4 h-4 animate-spin text-[#0f8a4f]" />
              Verifying reset link...
            </div>
          ) : resetSuccess ? (
            <div className="space-y-5">
              <div className="p-3.5 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-start gap-2.5 text-[13px] text-[#0c7542]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Your password has been reset successfully.</span>
              </div>
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[13px] font-semibold ui-transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Login
              </Link>
            </div>
          ) : !tokenValid ? (
            <div className="space-y-5">
              <div
                role="alert"
                className="p-3.5 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] flex items-start gap-2.5 text-[12.5px] text-[#991b1b]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
                <span>{tokenError}</span>
              </div>
              <Link
                to="/forgot-password"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[13px] font-semibold ui-transition"
              >
                Request a New Reset Link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-password"
                  className="block text-[12px] font-semibold text-[#334155]"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full pl-3 pr-10 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-[#64748b] hover:text-[#0f1722]"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-[12px] font-semibold text-[#334155]"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-3 pr-10 py-2.5 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[13px] text-[#0f1722] placeholder:text-[#94a3b8] focus:outline-none ui-transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-[#64748b] hover:text-[#0f1722]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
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
                {submitting ? 'Resetting Password...' : 'Reset Password'}
              </button>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] flex items-start gap-2.5 text-[12px] text-[#991b1b]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>
          )}

          {!resetSuccess && (
            <div className="pt-4 border-t border-[#eef2f6] flex items-center justify-between text-[12px]">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-[#475569] hover:text-[#0f1722] font-medium ui-transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Login
              </Link>
              <span className="font-mono text-[10px] font-semibold text-[#0f8a4f] uppercase">
                Secure Auth
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
