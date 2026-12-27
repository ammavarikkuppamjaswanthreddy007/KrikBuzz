import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { prisma } from '../database/prisma.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { authService } from '../services/authService.js';
import { verifyEmailTransporter } from '../services/emailService.js';

const RECOVERY_COOKIE_NAME = 'kbz_recovery';

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function setRecoveryCookie(res: Response, token: string, maxAgeSeconds: number): void {
  res.cookie(RECOVERY_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/api/auth/forgot-password',
    maxAge: maxAgeSeconds * 1000,
  });
}

function clearRecoveryCookie(res: Response): void {
  res.clearCookie(RECOVERY_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.isProduction ? 'none' : 'lax',
    secure: env.isProduction,
    path: '/api/auth/forgot-password',
  });
}

export async function signup(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password, favoriteTeamCode } = req.body as {
      name: string;
      email: string;
      password: string;
      favoriteTeamCode?: string;
    };
    const result = await authService.signup({
      name,
      email,
      password,
      favoriteTeamCode,
    });

    res.status(201).json({
      data: result,
      meta: {
        message: 'Account created successfully.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body as {
      email: string;
      password: string;
    };
    const result = await authService.login({ email, password });

    res.status(200).json({
      data: result,
      meta: {
        persistence: 'SQLITE_PRISMA',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    const user = await authService.getUserById(req.user.sub);
    if (!user) {
      return next(new AppError('User account no longer exists.', 404, 'USER_NOT_FOUND'));
    }
    res.status(200).json({ data: user });
  } catch (err) {
    next(err);
  }
}

export async function getProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user?.sub;
    if (!userId) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        handle: true,
        email: true,
        role: true,
        favoriteTeamCode: true,
        points: true,
        accuracy: true,
        streak: true,
        predictionsWon: true,
        predictionsTotal: true,
        badge: true,
        createdAt: true,
      },
    });

    if (!user) {
      return next(new AppError('User account not found.', 404, 'USER_NOT_FOUND'));
    }

    const [higherRanked, predictions, overPredictions, chatMessages] =
      await Promise.all([
        prisma.user.count({
          where: { points: { gt: user.points } },
        }),
        prisma.prediction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            matchId: true,
            question: true,
            category: true,
            selectedLabel: true,
            pointsReward: true,
            status: true,
            createdAt: true,
          },
        }),
        prisma.overPrediction.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            matchId: true,
            overNumber: true,
            bucket: true,
            actualRuns: true,
            actualBucket: true,
            pointsAwarded: true,
            status: true,
            createdAt: true,
          },
        }),
        prisma.chatMessage.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: 15,
          select: {
            id: true,
            matchId: true,
            text: true,
            timestamp: true,
            createdAt: true,
          },
        }),
      ]);

    res.status(200).json({
      data: {
        user,
        leaderboardRank: higherRanked + 1,
        predictions,
        overPredictions,
        chatMessages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user?.sub;
    if (!userId) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const body = req.body as { name?: unknown; favoriteTeamCode?: unknown };
    const updates: { name?: string; favoriteTeamCode?: string } = {};

    if (typeof body.name === 'string') {
      const cleanedName = body.name.trim();
      if (cleanedName.length < 2 || cleanedName.length > 60) {
        return next(
          new AppError('Display name must be between 2 and 60 characters.', 400, 'INVALID_NAME')
        );
      }
      updates.name = cleanedName;
    }

    if (typeof body.favoriteTeamCode === 'string') {
      const cleanedCode = body.favoriteTeamCode.trim().toUpperCase();
      if (!/^[A-Z]{2,5}$/.test(cleanedCode)) {
        return next(
          new AppError('Favorite team code must be 2 to 5 uppercase letters.', 400, 'INVALID_TEAM_CODE')
        );
      }
      updates.favoriteTeamCode = cleanedCode;
    }

    if (Object.keys(updates).length === 0) {
      return next(
        new AppError('Provide a display name or favorite team to update.', 400, 'NO_CHANGES')
      );
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updates,
      select: {
        id: true,
        name: true,
        handle: true,
        email: true,
        role: true,
        favoriteTeamCode: true,
        points: true,
        accuracy: true,
        streak: true,
        predictionsWon: true,
        predictionsTotal: true,
        badge: true,
        createdAt: true,
      },
    });

    res.status(200).json({ data: { user: updated } });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const result = await authService.requestPasswordReset(email);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function checkResetToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const result = await authService.validatePasswordResetToken(token);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, password } = req.body as { token: string; password: string };
    const result = await authService.resetPassword({ token, password });
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function getEmailServiceStatus(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const status = await verifyEmailTransporter();
    res.status(200).json({ data: status });
  } catch (err) {
    next(err);
  }
}

export async function requestOtp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const result = await authService.requestPasswordResetOtp(email);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function resendOtp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const result = await authService.requestPasswordResetOtp(email);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function verifyOtp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, otp } = req.body as { email: string; otp: string };
    const result = await authService.verifyPasswordResetOtp({ email, otp });
    // Store short-lived recovery token strictly in an HttpOnly cookie (never in JSON body)
    setRecoveryCookie(res, result.recoveryToken, result.expiresInSeconds);
    res.status(200).json({
      data: {
        verified: true,
        message: 'Email verified successfully.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecoveryStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = readCookie(req, RECOVERY_COOKIE_NAME);
    const valid = await authService.isRecoverySessionValid(token);
    if (!valid) {
      clearRecoveryCookie(res);
      return next(
        new AppError(
          'Email verification is required before changing your password.',
          401,
          'RECOVERY_REQUIRED'
        )
      );
    }
    res.status(200).json({ data: { verified: true } });
  } catch (err) {
    next(err);
  }
}

export async function changePasswordAfterOtp(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const recoveryToken = readCookie(req, RECOVERY_COOKIE_NAME);
    const { password } = req.body as { password: string };
    const result = await authService.changePasswordWithRecovery({
      recoveryToken,
      password,
    });
    clearRecoveryCookie(res);
    res.status(200).json({ data: result });
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 401) {
      clearRecoveryCookie(res);
    }
    next(err);
  }
}

export async function cancelRecovery(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const recoveryToken = readCookie(req, RECOVERY_COOKIE_NAME);
    await authService.cancelRecoverySession(recoveryToken);
    clearRecoveryCookie(res);
    res.status(200).json({ data: { cancelled: true } });
  } catch (err) {
    next(err);
  }
}
