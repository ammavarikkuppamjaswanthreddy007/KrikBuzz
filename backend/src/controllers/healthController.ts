import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { verifyDatabaseConnection } from '../database/prisma.js';

function detectDatabaseProvider(): 'postgresql' | 'sqlite' | 'unknown' {
  const url = (process.env.DATABASE_URL ?? '').trim().toLowerCase();
  if (url.startsWith('postgresql://') || url.startsWith('postgres://')) {
    return 'postgresql';
  }
  if (url.startsWith('file:')) {
    return 'sqlite';
  }
  return 'unknown';
}

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const dbConnected = await verifyDatabaseConnection();
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'ok' : 'degraded',
    service: 'krikbuzz-live-api',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      provider: detectDatabaseProvider(),
      orm: 'prisma',
      connected: dbConnected,
    },
    dataMode: 'DEMO_SEEDED',
  });
}
