import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  cancelRecovery,
  changePasswordAfterOtp,
  checkResetToken,
  forgotPassword,
  getEmailServiceStatus,
  getMe,
  getProfile,
  getRecoveryStatus,
  login,
  requestOtp,
  resendOtp,
  resetPassword,
  signup,
  updateProfile,
  verifyOtp,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  validateForgotPassword,
  validateLogin,
  validateOtpVerify,
  validateRecoveryChangePassword,
  validateResetPassword,
  validateSignup,
} from '../middleware/validateAuth.js';

function createRateLimiter(options: {
  windowMs: number;
  maxHits: number;
  message: string;
  keyFn?: (req: Request) => string;
}) {
  const buckets = new Map<string, number[]>();
  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = options.keyFn
      ? options.keyFn(req)
      : req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((ts) => now - ts < options.windowMs);
    if (recent.length >= options.maxHits) {
      return next(new AppError(options.message, 429, 'RATE_LIMITED'));
    }
    recent.push(now);
    buckets.set(key, recent);
    next();
  };
}

const passwordResetRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxHits: 6,
  message: 'Too many password reset attempts. Please wait a few minutes and try again.',
});

const otpRequestRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxHits: 5,
  message: 'Too many OTP requests. Please wait a few minutes before requesting another code.',
  keyFn: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${req.ip || req.socket.remoteAddress || 'unknown'}:${email}`;
  },
});

const otpResendCooldownLimiter = createRateLimiter({
  windowMs: 30 * 1000,
  maxHits: 1,
  message: 'Please wait 30 seconds before requesting another OTP.',
  keyFn: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `resend:${req.ip || req.socket.remoteAddress || 'unknown'}:${email}`;
  },
});

const otpVerifyRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxHits: 10,
  message: 'Too many verification attempts. Please wait a few minutes and try again.',
});

export const authRoutes = Router();

authRoutes.post('/signup', validateSignup, signup);
authRoutes.post('/login', validateLogin, login);

// Gmail OTP-based Forgot Password workflow
authRoutes.get('/email-status', getEmailServiceStatus);
authRoutes.post('/forgot-password/request-otp', otpRequestRateLimiter, validateForgotPassword, requestOtp);
authRoutes.post('/forgot-password/resend-otp', otpResendCooldownLimiter, otpRequestRateLimiter, validateForgotPassword, resendOtp);
authRoutes.post('/forgot-password/verify-otp', otpVerifyRateLimiter, validateOtpVerify, verifyOtp);
authRoutes.get('/forgot-password/recovery-status', getRecoveryStatus);
authRoutes.post('/forgot-password/change-password', passwordResetRateLimiter, validateRecoveryChangePassword, changePasswordAfterOtp);
authRoutes.post('/forgot-password/cancel-recovery', cancelRecovery);

// Preserved legacy link-based reset endpoints
authRoutes.post('/forgot-password', passwordResetRateLimiter, validateForgotPassword, forgotPassword);
authRoutes.get('/reset-password/validate', checkResetToken);
authRoutes.post('/reset-password', passwordResetRateLimiter, validateResetPassword, resetPassword);

authRoutes.get('/me', requireAuth, getMe);
authRoutes.get('/profile', requireAuth, getProfile);
authRoutes.patch('/profile', requireAuth, updateProfile);
