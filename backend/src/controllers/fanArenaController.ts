import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { broadcastChatMessage } from '../realtime/socketServer.js';
import {
  enforceChatRateLimit,
  moderateChatMessage,
} from '../services/chatModeration.js';
import { fanArenaService } from '../services/fanArenaService.js';
import {
  isValidBucket,
  overPredictionService,
} from '../services/overPredictionService.js';

export async function getAllPredictions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const polls = await fanArenaService.listAllPolls(req.user?.sub);
    res.status(200).json({
      data: polls,
      meta: {
        total: polls.length,
        source: 'SQLITE_PRISMA',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchPredictions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const polls = await fanArenaService.listMatchPolls(matchId, req.user?.sub);
    res.status(200).json({
      data: polls,
      meta: {
        matchId,
        total: polls.length,
        source: 'SQLITE_PRISMA',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitMatchPrediction(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(
        new AppError('Please sign in to save predictions.', 401, 'UNAUTHORIZED')
      );
    }
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const { pollId, selectedOptionId } = (req.body ?? {}) as {
      pollId?: unknown;
      selectedOptionId?: unknown;
    };

    if (typeof pollId !== 'string' || typeof selectedOptionId !== 'string') {
      return next(
        new AppError(
          'Both pollId and selectedOptionId are required.',
          400,
          'VALIDATION_ERROR'
        )
      );
    }

    const result = await fanArenaService.submitPrediction({
      matchId,
      userId: req.user.sub,
      pollId,
      selectedOptionId,
    });

    res.status(201).json({
      data: result.poll,
      meta: {
        savedPredictionId: result.savedPredictionId,
        source: 'SQLITE_PRISMA',
        message: 'Prediction saved to database.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchLeaderboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const tfRaw =
      typeof req.query.timeframe === 'string'
        ? req.query.timeframe.toUpperCase()
        : 'SEASON';
    const timeframe =
      tfRaw === 'MATCH' || tfRaw === 'WEEKLY' || tfRaw === 'SEASON'
        ? tfRaw
        : 'SEASON';

    const rows = await fanArenaService.getMatchLeaderboard(matchId, timeframe);

    res.status(200).json({
      data: rows,
      meta: {
        matchId,
        timeframe,
        total: rows.length,
        source: 'SQLITE_PRISMA',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const messages = await fanArenaService.listChatMessages(matchId);
    res.status(200).json({
      data: messages,
      meta: {
        matchId,
        total: messages.length,
        source: 'SQLITE_PRISMA',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function postMatchChat(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(
        new AppError('Please sign in to post in fan chat.', 401, 'UNAUTHORIZED')
      );
    }
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const { text } = (req.body ?? {}) as { text?: unknown };
    if (typeof text !== 'string') {
      return next(new AppError('Message text is required.', 400, 'VALIDATION_ERROR'));
    }

    // 1. Rate limit: 5 messages per 10 seconds per user (returns 429)
    enforceChatRateLimit(req.user.sub);

    // 2. Moderation BEFORE saving to DB or broadcasting (returns 422)
    const cleanText = moderateChatMessage(text);

    // 3. Persist to SQLite
    const message = await fanArenaService.createChatMessage({
      matchId,
      userId: req.user.sub,
      text: cleanText,
    });

    // 4. Broadcast live over WebSocket room
    broadcastChatMessage(matchId, message);

    res.status(201).json({
      data: message,
      meta: {
        source: 'SQLITE_PRISMA',
        moderated: true,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getOverPredictions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const state = await overPredictionService.getState(matchId, req.user?.sub);
    res.status(200).json({ data: state });
  } catch (err) {
    next(err);
  }
}

export async function postOverPrediction(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(
        new AppError('Please sign in to submit over predictions.', 401, 'UNAUTHORIZED')
      );
    }
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const { overNumber, bucket } = (req.body ?? {}) as {
      overNumber?: unknown;
      bucket?: unknown;
    };

    if (
      typeof overNumber !== 'number' ||
      !Number.isInteger(overNumber) ||
      overNumber < 1
    ) {
      return next(
        new AppError('A valid integer overNumber is required.', 400, 'VALIDATION_ERROR')
      );
    }

    if (!isValidBucket(bucket)) {
      return next(
        new AppError(
          'Bucket must be one of: "0-5", "6-10", or "11+".',
          400,
          'VALIDATION_ERROR'
        )
      );
    }

    const result = await overPredictionService.submitPrediction({
      matchId,
      userId: req.user.sub,
      overNumber,
      bucket,
    });

    res.status(201).json({
      data: result,
      meta: {
        source: 'SQLITE_PRISMA',
        scoringRules: { exact: 10, adjacent: 3, miss: 0 },
      },
    });
  } catch (err) {
    next(err);
  }
}
