import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import type { AuthTokenPayload, PublicUser, UserRole } from '../types/auth.js';
import {
  isEmailConfigured,
  sendPasswordResetEmail,
  sendPasswordResetOtpEmail,
} from './emailService.js';

const SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MINUTES = 20;
const OTP_TTL_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;
const RECOVERY_SESSION_TTL_MINUTES = 10;

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hashOtp(userId: string, otp: string): string {
  return crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`${userId}:${otp}`)
    .digest('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function toPublicUser(user: {
  id: string;
  name: string;
  handle: string;
  email: string;
  role: string;
  favoriteTeamCode: string;
  points: number;
  accuracy: number;
  streak: number;
  predictionsWon: number;
  predictionsTotal: number;
  badge: string | null;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    handle: user.handle,
    email: user.email,
    role: user.role === 'ADMIN' ? 'ADMIN' : 'FAN',
    favoriteTeamCode: user.favoriteTeamCode,
    points: user.points,
    accuracy: user.accuracy,
    streak: user.streak,
    predictionsWon: user.predictionsWon,
    predictionsTotal: user.predictionsTotal,
    badge: user.badge,
    createdAt: user.createdAt.toISOString(),
  };
}

function signToken(user: PublicUser): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

async function generateUniqueHandle(baseName: string): Promise<string> {
  const slug =
    baseName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 18) || 'cricket_fan';

  let candidate = slug;
  let attempt = 0;
  while (
    await prisma.user.findUnique({ where: { handle: candidate }, select: { id: true } })
  ) {
    attempt += 1;
    candidate = `${slug}_${Math.floor(100 + Math.random() * 900)}`;
    if (attempt > 6) {
      candidate = `${slug}_${Date.now().toString().slice(-5)}`;
      break;
    }
  }
  return candidate;
}

export const authService = {
  async signup(input: {
    name: string;
    email: string;
    password: string;
    favoriteTeamCode?: string;
  }): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        'An account with this email already exists.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const handle = await generateUniqueHandle(input.name);
    const favTeam =
      typeof input.favoriteTeamCode === 'string' &&
      input.favoriteTeamCode.trim().length > 0
        ? input.favoriteTeamCode.trim().toUpperCase().slice(0, 4)
        : 'IND';

    const created = await prisma.user.create({
      data: {
        name: input.name.trim(),
        handle,
        email: normalizedEmail,
        passwordHash,
        role: 'FAN',
        favoriteTeamCode: favTeam,
      },
    });

    const user = toPublicUser(created);
    return { token: signToken(user), user };
  },

  async login(input: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const record = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!record) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const matches = await bcrypt.compare(input.password, record.passwordHash);
    if (!matches) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const user = toPublicUser(record);
    return { token: signToken(user), user };
  },

  async getUserById(id: string): Promise<PublicUser | null> {
    const record = await prisma.user.findUnique({ where: { id } });
    return record ? toPublicUser(record) : null;
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const genericMessage =
      'If an account exists for that email address, a password reset link has been sent.';

    // Fail loudly without checking account existence when SMTP is unconfigured
    // so we never falsely claim an email was sent or enumerate registered users.
    if (!isEmailConfigured()) {
      throw new AppError(
        'Password reset email service is not configured on this server yet. Please configure SMTP settings in backend/.env and try again.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      return { message: genericMessage };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    // Invalidate any prior unused reset tokens for this user before creating a new one
    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    const resetUrl = `${env.appBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
        expiresMinutes: RESET_TOKEN_TTL_MINUTES,
      });
    } catch (err) {
      // Remove token if delivery failed so dead tokens aren't left active
      await prisma.passwordResetToken.deleteMany({ where: { tokenHash } }).catch(() => undefined);
      throw err;
    }

    return { message: genericMessage };
  },

  async validatePasswordResetToken(rawToken: string): Promise<{ valid: true }> {
    const cleaned = rawToken.trim();
    if (cleaned.length < 16) {
      throw new AppError('This password reset link is invalid.', 400, 'INVALID_RESET_TOKEN');
    }

    const tokenHash = hashResetToken(cleaned);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, usedAt: true, expiresAt: true },
    });

    if (!record) {
      throw new AppError('This password reset link is invalid.', 400, 'INVALID_RESET_TOKEN');
    }
    if (record.usedAt) {
      throw new AppError(
        'This password reset link has already been used. Please request a new one.',
        400,
        'USED_RESET_TOKEN'
      );
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        'This password reset link has expired. Please request a new one.',
        400,
        'EXPIRED_RESET_TOKEN'
      );
    }

    return { valid: true };
  },

  async resetPassword(input: { token: string; password: string }): Promise<{ message: string }> {
    const tokenHash = hashResetToken(input.token.trim());
    const now = new Date();

    const existing = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, usedAt: true, expiresAt: true },
    });

    if (!existing) {
      throw new AppError('This password reset link is invalid.', 400, 'INVALID_RESET_TOKEN');
    }
    if (existing.usedAt) {
      throw new AppError(
        'This password reset link has already been used. Please request a new one.',
        400,
        'USED_RESET_TOKEN'
      );
    }
    if (existing.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(
        'This password reset link has expired. Please request a new one.',
        400,
        'EXPIRED_RESET_TOKEN'
      );
    }

    const newPasswordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    await prisma.$transaction(async (tx) => {
      // Atomic single-use claim prevents concurrent token reuse races
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: existing.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        throw new AppError(
          'This password reset link is no longer valid. Please request a new one.',
          400,
          'USED_RESET_TOKEN'
        );
      }

      await tx.user.update({
        where: { id: existing.userId },
        data: { passwordHash: newPasswordHash },
      });

      // Invalidate any remaining open reset tokens for this user
      await tx.passwordResetToken.updateMany({
        where: { userId: existing.userId, usedAt: null },
        data: { usedAt: now },
      });
    });

    return { message: 'Your password has been reset successfully.' };
  },

  async requestPasswordResetOtp(email: string): Promise<{
    message: string;
    expiresInSeconds: number;
  }> {
    const genericMessage =
      'If an account exists for that email address, a 6-digit verification OTP has been sent to Gmail.';

    // Fail honestly before checking user existence when Gmail SMTP is not configured
    if (!isEmailConfigured()) {
      throw new AppError(
        'Gmail SMTP is not configured yet. Please add GMAIL_USER and GMAIL_APP_PASSWORD (Google App Password) to backend/.env and restart the backend.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      return { message: genericMessage, expiresInSeconds: OTP_TTL_MINUTES * 60 };
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashOtp(user.id, otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    // Invalidate all previous unused OTPs & any stale recovery sessions for this user
    await prisma.$transaction([
      prisma.passwordResetOtp.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetOtp.updateMany({
        where: { userId: user.id, recoveryTokenHash: { not: null } },
        data: { recoveryTokenHash: null, recoveryExpiresAt: null },
      }),
      prisma.passwordResetOtp.create({
        data: {
          userId: user.id,
          email: user.email,
          otpHash,
          expiresAt,
        },
      }),
    ]);

    try {
      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        expiresMinutes: OTP_TTL_MINUTES,
      });
    } catch (err) {
      // Remove OTP if Gmail delivery failed so dead codes are never kept active
      await prisma.passwordResetOtp.deleteMany({ where: { userId: user.id, otpHash } }).catch(() => undefined);
      throw err;
    }

    return { message: genericMessage, expiresInSeconds: OTP_TTL_MINUTES * 60 };
  },

  async verifyPasswordResetOtp(input: {
    email: string;
    otp: string;
  }): Promise<{ recoveryToken: string; expiresInSeconds: number }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const cleanedOtp = input.otp.trim();
    const now = new Date();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (!user) {
      throw new AppError(
        'Incorrect or expired verification OTP. Please check the code and try again.',
        400,
        'INVALID_OTP'
      );
    }

    const record = await prisma.passwordResetOtp.findFirst({
      where: { userId: user.id, usedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new AppError(
        'No active verification OTP found. Please request a new OTP.',
        400,
        'INVALID_OTP'
      );
    }

    if (record.expiresAt.getTime() <= now.getTime()) {
      await prisma.passwordResetOtp.update({
        where: { id: record.id },
        data: { usedAt: now },
      });
      throw new AppError(
        'Your verification OTP has expired. Please request a new OTP.',
        400,
        'EXPIRED_OTP'
      );
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.passwordResetOtp.update({
        where: { id: record.id },
        data: { usedAt: now },
      });
      throw new AppError(
        'Too many incorrect attempts. Please request a new OTP.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }

    const expectedHash = hashOtp(user.id, cleanedOtp);
    if (!safeHexEqual(record.otpHash, expectedHash)) {
      const nextAttempts = record.attempts + 1;
      await prisma.passwordResetOtp.update({
        where: { id: record.id },
        data: {
          attempts: nextAttempts,
          ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { usedAt: now } : {}),
        },
      });
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        throw new AppError(
          'Too many incorrect attempts. This OTP has been invalidated. Please request a new OTP.',
          429,
          'OTP_MAX_ATTEMPTS'
        );
      }
      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      throw new AppError(
        `Incorrect OTP. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        400,
        'INVALID_OTP'
      );
    }

    // Valid OTP: atomically mark OTP used (single-use) and issue short-lived HttpOnly recovery token
    const recoveryToken = crypto.randomBytes(32).toString('hex');
    const recoveryTokenHash = hashResetToken(recoveryToken);
    const recoveryExpiresAt = new Date(Date.now() + RECOVERY_SESSION_TTL_MINUTES * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetOtp.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: {
          usedAt: now,
          recoveryTokenHash,
          recoveryExpiresAt,
        },
      });
      if (claimed.count !== 1) {
        throw new AppError(
          'This OTP has already been used or expired. Please request a new OTP.',
          400,
          'USED_OTP'
        );
      }
    });

    return {
      recoveryToken,
      expiresInSeconds: RECOVERY_SESSION_TTL_MINUTES * 60,
    };
  },

  async isRecoverySessionValid(rawRecoveryToken: string | undefined): Promise<boolean> {
    if (!rawRecoveryToken || rawRecoveryToken.trim().length < 32) return false;
    const tokenHash = hashResetToken(rawRecoveryToken.trim());
    const record = await prisma.passwordResetOtp.findUnique({
      where: { recoveryTokenHash: tokenHash },
      select: { id: true, recoveryExpiresAt: true },
    });
    if (!record?.recoveryExpiresAt) return false;
    return record.recoveryExpiresAt.getTime() > Date.now();
  },

  async changePasswordWithRecovery(input: {
    recoveryToken: string | undefined;
    password: string;
  }): Promise<{ message: string }> {
    const raw = input.recoveryToken?.trim() ?? '';
    if (raw.length < 32) {
      throw new AppError(
        'Email verification is required before changing your password. Please verify an OTP first.',
        401,
        'RECOVERY_REQUIRED'
      );
    }

    const tokenHash = hashResetToken(raw);
    const now = new Date();
    const record = await prisma.passwordResetOtp.findUnique({
      where: { recoveryTokenHash: tokenHash },
      select: { id: true, userId: true, recoveryExpiresAt: true },
    });

    if (!record?.recoveryExpiresAt || record.recoveryExpiresAt.getTime() <= now.getTime()) {
      throw new AppError(
        'Your verification session has expired or is invalid. Please request a new OTP.',
        401,
        'RECOVERY_EXPIRED'
      );
    }

    const newPasswordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetOtp.updateMany({
        where: {
          id: record.id,
          recoveryTokenHash: tokenHash,
          recoveryExpiresAt: { gt: now },
        },
        data: {
          recoveryTokenHash: null,
          recoveryExpiresAt: null,
        },
      });
      if (claimed.count !== 1) {
        throw new AppError(
          'Your verification session is no longer valid. Please request a new OTP.',
          401,
          'RECOVERY_EXPIRED'
        );
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash: newPasswordHash },
      });

      // Clear any remaining recovery sessions / unused OTPs for this user
      await tx.passwordResetOtp.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.passwordResetOtp.updateMany({
        where: { userId: record.userId, recoveryTokenHash: { not: null } },
        data: { recoveryTokenHash: null, recoveryExpiresAt: null },
      });
    });

    return { message: 'Your password has been changed successfully!' };
  },

  async cancelRecoverySession(rawRecoveryToken: string | undefined): Promise<void> {
    if (!rawRecoveryToken || rawRecoveryToken.trim().length < 32) return;
    const tokenHash = hashResetToken(rawRecoveryToken.trim());
    await prisma.passwordResetOtp
      .updateMany({
        where: { recoveryTokenHash: tokenHash },
        data: { recoveryTokenHash: null, recoveryExpiresAt: null },
      })
      .catch(() => undefined);
  },
};
