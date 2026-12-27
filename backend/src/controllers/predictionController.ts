import type { NextFunction, Request, Response } from 'express';
import {
  PREDICTION_POINTS,
  type StructuredPredictionCategory,
} from '../config/predictionConfig.js';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorHandler.js';
import { structuredPredictionService } from '../services/structuredPredictionService.js';

const VALID_CATEGORIES = new Set<StructuredPredictionCategory>(
  Object.keys(PREDICTION_POINTS) as StructuredPredictionCategory[]
);

export async function getScoringRules(
  _req: Request,
  res: Response
): Promise<void> {
  res.status(200).json({ data: structuredPredictionService.getScoringRules() });
}

export async function getPredictionBoard(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.matchId === 'string' ? req.params.matchId : '';
    const board = await structuredPredictionService.getMatchBoard(
      matchId,
      req.user?.sub
    );
    res.status(200).json({ data: board });
  } catch (err) {
    next(err);
  }
}

export async function submitStructuredPrediction(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(
        new AppError('Please log in to submit a prediction.', 401, 'UNAUTHORIZED')
      );
    }

    const { matchId, category, selectedOptionId } = (req.body ?? {}) as {
      matchId?: unknown;
      category?: unknown;
      selectedOptionId?: unknown;
    };

    if (
      typeof matchId !== 'string' ||
      typeof category !== 'string' ||
      typeof selectedOptionId !== 'string'
    ) {
      return next(
        new AppError(
          'matchId, category, and selectedOptionId are required.',
          400,
          'VALIDATION_ERROR'
        )
      );
    }

    if (!VALID_CATEGORIES.has(category as StructuredPredictionCategory)) {
      return next(
        new AppError('Invalid prediction category.', 400, 'INVALID_CATEGORY')
      );
    }

    const result = await structuredPredictionService.submit({
      matchId,
      userId: req.user.sub,
      category: category as StructuredPredictionCategory,
      selectedOptionId,
    });

    res.status(201).json({
      data: result,
      meta: { message: 'Prediction saved successfully.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyPredictions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.sub) {
      return next(
        new AppError('Please log in to view your predictions.', 401, 'UNAUTHORIZED')
      );
    }
    const items = await structuredPredictionService.getUserPredictions(req.user.sub);
    res.status(200).json({ data: items });
  } catch (err) {
    next(err);
  }
}

export async function evaluateMatchPredictionsHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const result = await structuredPredictionService.evaluateCompletedMatch(matchId);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function getGenuineLeaderboardHandler(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawScope =
      typeof req.query.scope === 'string' ? req.query.scope.toUpperCase() : 'ALL_TIME';
    const scope = rawScope === 'TOURNAMENT' ? 'TOURNAMENT' : 'ALL_TIME';
    const series =
      typeof req.query.series === 'string' && req.query.series.trim().length > 0
        ? req.query.series.trim()
        : undefined;

    const result = await structuredPredictionService.getGenuineLeaderboard({
      scope,
      series,
      currentUserId: req.user?.sub,
    });
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}
