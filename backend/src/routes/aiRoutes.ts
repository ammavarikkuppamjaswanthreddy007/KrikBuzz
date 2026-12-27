import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { getAiStatus, postAiChat, postAiPredict, postAiSituationCommentary } from '../controllers/aiController.js';
import { AppError } from '../middleware/errorHandler.js';

// In-memory rate limiter protecting free-tier Gemini quota (10 requests / min per IP)
const AI_WINDOW_MS = 60_000;
const AI_MAX_REQUESTS = 10;
const aiHitsByIp = new Map<string, number[]>();

function aiRateLimiter(req: Request, _res: Response, next: NextFunction) {
  const ip = req.ip ?? req.socket.remoteAddress ?? 'local';
  const now = Date.now();
  const recent = (aiHitsByIp.get(ip) ?? []).filter((t) => now - t < AI_WINDOW_MS);

  if (recent.length >= AI_MAX_REQUESTS) {
    next(
      new AppError(
        'Too many AI requests. Free-tier rate limit reached (max 10 per minute). Please wait a moment.',
        429,
        'AI_RATE_LIMIT'
      )
    );
    return;
  }

  recent.push(now);
  aiHitsByIp.set(ip, recent);
  next();
}

export const aiRoutes = Router();

aiRoutes.get('/status', getAiStatus);
aiRoutes.post('/chat', aiRateLimiter, postAiChat);
aiRoutes.post('/predict', aiRateLimiter, postAiPredict);
aiRoutes.post('/situation-commentary', aiRateLimiter, postAiSituationCommentary);
