import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { geminiService, type ChatTurn } from '../services/geminiService.js';

export function getAiStatus(_req: Request, res: Response): void {
  res.status(200).json({
    data: geminiService.getStatus(),
  });
}

export async function postAiChat(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { matchId, question, history } = (req.body ?? {}) as {
      matchId?: unknown;
      question?: unknown;
      history?: unknown;
    };

    const resolvedMatchId =
      typeof matchId === 'string' && matchId.trim().length > 0
        ? matchId.trim()
        : 'ind-vs-aus-2026';

    if (
      typeof question !== 'string' ||
      question.trim().length === 0 ||
      question.trim().length > 1000
    ) {
      return next(
        new AppError(
          'Question must be between 1 and 1000 characters.',
          400,
          'VALIDATION_ERROR'
        )
      );
    }

    const safeHistory: ChatTurn[] = Array.isArray(history)
      ? history
          .filter(
            (item): item is ChatTurn =>
              typeof item === 'object' &&
              item !== null &&
              ((item as ChatTurn).role === 'user' ||
                (item as ChatTurn).role === 'assistant') &&
              typeof (item as ChatTurn).text === 'string'
          )
          .slice(-8)
      : [];

    const result = await geminiService.askMatchAssistant({
      matchId: resolvedMatchId,
      question: question.trim(),
      history: safeHistory,
    });

    res.status(200).json({
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function postAiPredict(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { matchId } = (req.body ?? {}) as { matchId?: unknown };
    if (typeof matchId !== 'string' || matchId.trim().length === 0) {
      return next(new AppError('matchId is required.', 400, 'VALIDATION_ERROR'));
    }
    const result = await geminiService.predictMatchOutcome(matchId.trim());
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function postAiSituationCommentary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { matchId } = (req.body ?? {}) as { matchId?: unknown };
    if (typeof matchId !== 'string' || matchId.trim().length === 0) {
      return next(new AppError('matchId is required.', 400, 'VALIDATION_ERROR'));
    }
    const result = await geminiService.generateSituationCommentary(matchId.trim());
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function postBallAiCommentary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const matchId = typeof req.params.id === 'string' ? req.params.id : '';
    const ballId = typeof req.params.ballId === 'string' ? req.params.ballId : '';

    const result = await geminiService.generateBallCommentary({ matchId, ballId });
    res.status(200).json({
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
