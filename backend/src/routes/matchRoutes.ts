import { Router } from 'express';
import { postBallAiCommentary } from '../controllers/aiController.js';
import {
  getMatchChat,
  getMatchLeaderboard,
  getMatchPredictions,
  getOverPredictions,
  postMatchChat,
  postOverPrediction,
  submitMatchPrediction,
} from '../controllers/fanArenaController.js';
import { getMatchById, listMatches, patchMatchStatus } from '../controllers/matchController.js';
import { evaluateMatchPredictionsHandler } from '../controllers/predictionController.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { LIVE_MATCH_ID, liveMatchEngine } from '../services/liveMatchEngine.js';

export const matchRoutes = Router();

matchRoutes.get('/', listMatches);
matchRoutes.get('/:id', getMatchById);
matchRoutes.patch('/:id', requireAuth, requireRole('ADMIN'), patchMatchStatus);

matchRoutes.get('/:id/leaderboard', getMatchLeaderboard);
matchRoutes.get('/:id/predictions', optionalAuth, getMatchPredictions);
matchRoutes.post('/:id/predictions', requireAuth, submitMatchPrediction);
matchRoutes.post('/:id/predictions/evaluate', requireAuth, evaluateMatchPredictionsHandler);
matchRoutes.get('/:id/over-predictions', optionalAuth, getOverPredictions);
matchRoutes.post('/:id/over-predictions', requireAuth, postOverPrediction);
matchRoutes.get('/:id/chat', getMatchChat);
matchRoutes.post('/:id/chat', requireAuth, postMatchChat);
matchRoutes.post('/:id/balls/:ballId/ai-commentary', postBallAiCommentary);

// Safe Demo-only chase restart endpoint (ADMIN only; rejects real SportScore & non-demo matches)
matchRoutes.post('/:id/demo-reset', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    if (req.params.id !== LIVE_MATCH_ID) {
      res.status(400).json({ error: { message: 'Only the dedicated simulated demo match can be restarted.' } });
      return;
    }
    await liveMatchEngine.resetDemoChase();
    liveMatchEngine.start();
    res.json({ data: { matchId: LIVE_MATCH_ID, status: 'LIVE', restarted: true } });
  } catch (err) {
    next(err);
  }
});
