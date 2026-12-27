import type { NextFunction, Request, Response } from 'express';
import { cricketHubService } from '../services/cricketHubService.js';

export async function listPlayers(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getPlayers({
      format: typeof req.query.format === 'string' ? req.query.format : undefined,
      team: typeof req.query.team === 'string' ? req.query.team : undefined,
      series: typeof req.query.series === 'string' ? req.query.series : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getPlayerDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getPlayerById(String(req.params.playerId ?? ''));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listSeries(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getSeries({
      format: typeof req.query.format === 'string' ? req.query.format : undefined,
      team: typeof req.query.team === 'string' ? req.query.team : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getSeriesDetail(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getSeriesById(String(req.params.seriesId ?? ''));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getRankings(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getRankings();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getNews(_req: Request, res: Response, next: NextFunction) {
  try {
    const data = await cricketHubService.getNews();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
