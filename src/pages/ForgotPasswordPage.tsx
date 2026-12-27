import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/brand/BrandLogo';
import { authService } from '../services/authService';

type RecoveryStep = 'email' | 'otp' | 'verified' | 'change-password' | 'success';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<RecoveryStep>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Live 1s countdown while waiting for OTP verification
  useEffect(() => {
    if (step !== 'otp') return;
    const timer = window.setInterval(() => {
      setOtpSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanedEmail = email.trim();
    if (!EMAIL_PATTERN.test(cleanedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await authService.requestPasswordOtp(cleanedEmail);
      setEmail(cleanedEmail);
      setOtp('');
      setOtpSecondsLeft(result.expiresInSeconds || 300);
      setResendCooldown(30);
      setInfoMsg(result.message);
      setStep('otp');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to send verification OTP right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendOtp() {
    if (resending || resendCooldown > 0) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);

    try {
      const result = await authService.resendPasswordOtp(email.trim());
      setOtp('');
      setOtpSecondsLeft(result.expiresInSeconds || 300);
      setResendCooldown(30);
      setInfoMsg('A new 6-digit verification OTP has been sent. Previous codes are now invalid.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to resend OTP right now. Please try again.'
      );
    } finally {
      setResending(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanedOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setErrorMsg('Please enter a valid 6-digit verification OTP.');
      return;
    }

    if (otpSecondsLeft <= 0) {
      setErrorMsg('Your verification OTP has expired. Please click Resend OTP to get a new code.');
      return;
    }

    setSubmitting(true);
    try {
      await authService.verifyPasswordOtp({ email: email.trim(), otp: cleanedOtp });
      setOtp('');
      setInfoMsg(null);
      setStep('verified');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Incorrect or expired OTP. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleContinueToLogin() {
    await authService.cancelRecoverySession();
    navigate('/login');
  }

  async function handleOpenChangePassword() {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await authService.checkRecoveryStatus();
      setStep('change-password');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Your verification session has expired. Please verify a new OTP.'
      );
      setStep('email');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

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
      await authService.changePasswordAfterOtp({
        password: newPassword,
        confirmPassword,
      });
      setNewPassword('');
      setConfirmPassword('');
      setStep('success');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to update your password. Please try again.'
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
            Secure Gmail OTP verification &amp; account recovery.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* STEP 1: EMAIL ENTRY */}
          {step === 'email' && (
            <>
              <div>
                <h1 className="text-[24px] font-bold tracking-[0.015em] text-[#0f1722]">
                  Forgot Your Password?
                </h1>
                <p className="mt-1.5 text-[13px] text-[#64748b]">
                  Enter your registered email address. We will send a verification OTP to your Gmail.
                </p>
              </div>

              <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-email"
                    className="block text-[12px] font-semibold text-[#334155]"
                  >
                    Email Address
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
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
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  {submitting ? 'Sending OTP...' : 'Send OTP'}
                </button>
              </form>
            </>
          )}

          {/* STEP 2: OTP VERIFICATION */}
          {step === 'otp' && (
            <>
              <div>
                <h1 className="text-[24px] font-bold tracking-[0.015em] text-[#0f1722]">
                  Verify Your Email
                </h1>
                <p className="mt-1.5 text-[13px] text-[#64748b]">
                  Enter the 6-digit verification code sent to your Gmail address.
                </p>
                <p className="mt-1 text-[12px] font-mono text-[#0f8a4f] truncate">
                  {email}
                </p>
              </div>

              {infoMsg && (
                <div className="p-3 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-start gap-2.5 text-[12px] text-[#0c7542]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="otp-code"
                      className="block text-[12px] font-semibold text-[#334155]"
                    >
                      6-Digit Verification OTP
                    </label>
                    <span
                      className={`font-mono text-[11.5px] font-semibold num-tabular ${
                        otpSecondsLeft <= 30 ? 'text-[#dc2626]' : 'text-[#0f8a4f]'
                      }`}
                    >
                      {otpSecondsLeft > 0
                        ? `Expires in ${formatCountdown(otpSecondsLeft)}`
                        : 'OTP Expired'}
                    </span>
                  </div>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-3 py-3 rounded-[3px] bg-[#f8fafc] border border-[#cbd5e1] focus:border-[#0f8a4f] focus:bg-white text-[22px] font-mono font-bold tracking-[0.45em] text-center text-[#0f1722] placeholder:text-[#94a3b8] placeholder:tracking-[0.35em] focus:outline-none ui-transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6 || otpSecondsLeft <= 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-60 disabled:cursor-not-allowed text-white text-[13px] font-semibold ui-transition"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  {submitting ? 'Verifying...' : 'Verify OTP'}
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setInfoMsg(null);
                    setOtp('');
                    setStep('email');
                  }}
                  className="inline-flex items-center gap-1 text-[#475569] hover:text-[#0f1722] font-medium ui-transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={resending || resendCooldown > 0}
                  onClick={() => void handleResendOtp()}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0f8a4f] hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resendCooldown > 0
                    ? `Resend OTP (${resendCooldown}s)`
                    : 'Resend OTP'}
                </button>
              </div>
            </>
          )}

          {/* STEP 3: EMAIL VERIFIED — TWO OPTIONS */}
          {step === 'verified' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-full bg-[#e8f6ef] border border-[#b6e3cb] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-[#0f8a4f]" />
                </span>
                <div>
                  <h1 className="text-[24px] font-bold tracking-[0.015em] text-[#0f1722]">
                    Email Verified Successfully
                  </h1>
                  <p className="mt-1.5 text-[13px] text-[#64748b]">
                    Your email address has been verified. What would you like to do next?
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void handleContinueToLogin()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-white hover:bg-[#f8fafc] border border-[#cbd5e1] text-[#0f1722] text-[13px] font-semibold ui-transition"
                >
                  Continue to Login
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleOpenChangePassword()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] disabled:opacity-60 text-white text-[13px] font-semibold ui-transition"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  Change Password
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CREATE A NEW PASSWORD */}
          {step === 'change-password' && (
            <>
              <div>
                <h1 className="text-[24px] font-bold tracking-[0.015em] text-[#0f1722]">
                  Create a New Password
                </h1>
                <p className="mt-1.5 text-[13px] text-[#64748b]">
                  Enter a strong password of at least 8 characters.
                </p>
              </div>

              <form onSubmit={handleUpdatePassword} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="block text-[12px] font-semibold text-[#334155]"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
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
                    htmlFor="confirm-new-password"
                    className="block text-[12px] font-semibold text-[#334155]"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-new-password"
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
                  {submitting ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </>
          )}

          {/* STEP 5: PASSWORD CHANGED SUCCESS */}
          {step === 'success' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-[3px] bg-[#e8f6ef] border border-[#b6e3cb] flex items-start gap-2.5 text-[13px] text-[#0c7542]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Your password has been changed successfully!</span>
              </div>
              <Link
                to="/login"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-[3px] bg-[#0f8a4f] hover:bg-[#0c7542] text-white text-[13px] font-semibold ui-transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Login
              </Link>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-[3px] bg-[#fef2f2] border border-[#fecaca] flex items-start gap-2.5 text-[12px] text-[#991b1b]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#dc2626]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step !== 'success' && (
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
