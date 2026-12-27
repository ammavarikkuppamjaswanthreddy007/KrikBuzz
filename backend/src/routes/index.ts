import { Router } from 'express';
import {
  getNews,
  getPlayerDetail,
  getRankings,
  getSeriesDetail,
  listPlayers,
  listSeries,
} from '../controllers/cricketHubController.js';
import { getAllPredictions } from '../controllers/fanArenaController.js';
import {
  getGenuineLeaderboardHandler,
  getMyPredictions,
  getPredictionBoard,
  getScoringRules,
  submitStructuredPrediction,
} from '../controllers/predictionController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { sportScoreService } from '../services/sportScoreService.js';
import { aiRoutes } from './aiRoutes.js';
import { authRoutes } from './authRoutes.js';
import { healthRoutes } from './healthRoutes.js';
import { matchRoutes } from './matchRoutes.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/matches', matchRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.get('/predictions', optionalAuth, getAllPredictions);
apiRouter.get('/predictions/scoring-rules', getScoringRules);
apiRouter.get('/predictions/board/:matchId', optionalAuth, getPredictionBoard);
apiRouter.post('/predictions/submit', requireAuth, submitStructuredPrediction);
apiRouter.get('/predictions/mine', requireAuth, getMyPredictions);
apiRouter.get('/leaderboard', optionalAuth, getGenuineLeaderboardHandler);
apiRouter.get('/players', listPlayers);
apiRouter.get('/players/:playerId', getPlayerDetail);
apiRouter.get('/series', listSeries);
apiRouter.get('/series/:seriesId', getSeriesDetail);
apiRouter.get('/rankings', getRankings);
apiRouter.get('/news', getNews);

// Free Real Cricket API routes (SportScore Public API — ₹0/mo, no key required, cached & attributed)
apiRouter.get('/live-cricket/status', (_req, res) => {
  res.json({ data: sportScoreService.getStatus() });
});
apiRouter.get('/live-cricket/matches', async (req, res, next) => {
  try {
    const rawLimit = Number.parseInt(String(req.query.limit ?? '30'), 10);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 30;
    const data = await sportScoreService.listRealMatches(limit);
    res.json({ data: { dataMode: 'REAL_API', provider: 'SportScore', ...data } });
  } catch (err) {
    next(err);
  }
});
apiRouter.get('/live-cricket/fixtures', async (req, res, next) => {
  try {
    const dateParam = typeof req.query.date === 'string' ? req.query.date : undefined;
    const data = await sportScoreService.getFixturesByDate(dateParam);
    res.json({ data: { dataMode: 'REAL_API', provider: 'SportScore', ...data } });
  } catch (err) {
    next(err);
  }
});
apiRouter.get('/live-cricket/matches/:id', async (req, res, next) => {
  try {
    const data = await sportScoreService.getMatchById(String(req.params.id ?? ''));
    res.json({ data: { dataMode: 'REAL_API', provider: 'SportScore', ...data } });
  } catch (err) {
    next(err);
  }
});
