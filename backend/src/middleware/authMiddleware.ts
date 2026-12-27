import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { AuthTokenPayload, UserRole } from '../types/auth.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

function parseBearerToken(header?: string): string | null {
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Requires a valid JWT bearer token on protected routes.
 */
export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = parseBearerToken(req.headers.authorization);
  if (!token) {
    return next(
      new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED')
    );
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
    req.user = decoded;
    next();
  } catch {
    next(new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN'));
  }
}

/**
 * Attaches user payload if a valid token is present; otherwise continues anonymously.
 */
export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = parseBearerToken(req.headers.authorization);
  if (!token) {
    next();
    return;
  }
  try {
    req.user = jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
  } catch {
    // Ignore invalid optional token and proceed anonymously
  }
  next();
}

/**
 * Enforces role-based authorization (e.g., ADMIN-only match updates).
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(
        new AppError('Authentication required.', 401, 'UNAUTHORIZED')
      );
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'You do not have permission to perform this action.',
          403,
          'FORBIDDEN'
        )
      );
    }
    next();
  };
}
