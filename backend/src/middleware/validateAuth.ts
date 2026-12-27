import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignup(req: Request, _res: Response, next: NextFunction): void {
  const { name, email, password } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    return next(
      new AppError(
        'Display name must be between 2 and 60 characters.',
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return next(
      new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR')
    );
  }

  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return next(
      new AppError(
        'Password must be between 8 and 128 characters.',
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  next();
}

export function validateLogin(req: Request, _res: Response, next: NextFunction): void {
  const { email, password } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return next(
      new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR')
    );
  }

  if (typeof password !== 'string' || password.length === 0) {
    return next(new AppError('Password is required.', 400, 'VALIDATION_ERROR'));
  }

  next();
}

export function validateForgotPassword(req: Request, _res: Response, next: NextFunction): void {
  const { email } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return next(
      new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR')
    );
  }

  next();
}

export function validateResetPassword(req: Request, _res: Response, next: NextFunction): void {
  const { token, password, confirmPassword } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof token !== 'string' || token.trim().length < 16) {
    return next(
      new AppError('Invalid or missing password reset token.', 400, 'INVALID_RESET_TOKEN')
    );
  }

  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return next(
      new AppError(
        'Password must be between 8 and 128 characters.',
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (typeof confirmPassword === 'string' && confirmPassword !== password) {
    return next(
      new AppError('Passwords do not match.', 400, 'VALIDATION_ERROR')
    );
  }

  next();
}

export function validateOtpVerify(req: Request, _res: Response, next: NextFunction): void {
  const { email, otp } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return next(
      new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR')
    );
  }

  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp.trim())) {
    return next(
      new AppError('Please enter a valid 6-digit verification OTP.', 400, 'INVALID_OTP_FORMAT')
    );
  }

  next();
}

export function validateRecoveryChangePassword(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const { password, confirmPassword } = (req.body ?? {}) as Record<string, unknown>;

  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return next(
      new AppError(
        'Password must be between 8 and 128 characters.',
        400,
        'VALIDATION_ERROR'
      )
    );
  }

  if (typeof confirmPassword !== 'string' || confirmPassword !== password) {
    return next(new AppError('Passwords do not match.', 400, 'VALIDATION_ERROR'));
  }

  next();
}
