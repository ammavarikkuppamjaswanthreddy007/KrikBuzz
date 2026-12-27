import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { matchService } from '../services/matchService.js';
import type { MatchFormat, MatchStatus } from '../types/cricket.js';

export async function listMatches(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const statusParam =
      typeof req.query.status === 'string'
        ? (req.query.status.toUpperCase() as MatchStatus)
        : undefined;
    const formatParam =
      typeof req.query.format === 'string'
        ? (req.query.format.toUpperCase() as MatchFormat)
        : undefined;

    const matches = await matchService.listMatches({
      status: statusParam,
      format: formatParam,
    });

    res.status(200).json({
      data: matches,
      meta: {
        total: matches.length,
        source: 'SQLITE_PRISMA',
        dataMode: 'DEMO_SEEDED',
        fetchedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const match = await matchService.findMatchById(matchId);

    if (!match) {
      return next(
        new AppError(
          `Match "${matchId}" was not found in the database.`,
          404,
          'MATCH_NOT_FOUND'
        )
      );
    }

    res.status(200).json({
      data: match,
      meta: {
        source: 'SQLITE_PRISMA',
        dataMode: 'DEMO_SEEDED',
        fetchedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function patchMatchStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const { status, statusNote } = (req.body ?? {}) as {
      status?: MatchStatus;
      statusNote?: string;
    };

    const updated = await matchService.updateMatchStatus(matchId, {
      status,
      statusNote,
    });
    if (!updated) {
      return next(new AppError(`Match "${matchId}" not found.`, 404, 'MATCH_NOT_FOUND'));
    }

    res.status(200).json({
      data: updated,
      meta: {
        source: 'SQLITE_PRISMA',
        updatedBy: 'ADMIN',
      },
    });
  } catch (err) {
    next(err);
  }
}
