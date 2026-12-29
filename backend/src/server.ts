import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectDatabase, verifyDatabaseConnection } from './database/prisma.js';
import { initSocketServer } from './realtime/socketServer.js';
import { liveMatchEngine } from './services/liveMatchEngine.js';

async function bootstrap() {
  const dbReady = await verifyDatabaseConnection();
  const app = createApp();
  const httpServer = http.createServer(app);

  initSocketServer(httpServer);

  const dbUrl = (process.env.DATABASE_URL ?? '').trim().toLowerCase();
  const dbProvider =
    dbUrl.startsWith('postgresql://') || dbUrl.startsWith('postgres://')
      ? 'PostgreSQL'
      : dbUrl.startsWith('file:')
        ? 'SQLite'
        : 'UnknownDB';

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[krikbuzz-live-api] listening on 0.0.0.0:${env.port} (${env.nodeEnv}) — ${dbProvider}/Prisma ${
        dbReady ? 'CONNECTED' : 'UNAVAILABLE'
      } · WebSockets READY · CORS origins: ${env.corsOrigins.join(', ')}`
    );

    if (dbReady && process.env.DISABLE_LIVE_ENGINE !== 'true') {
      liveMatchEngine.start();
    }
  });

  function shutdown(signal: string) {
    console.log(`[krikbuzz-live-api] received ${signal}, closing services...`);
    liveMatchEngine.stop();
    httpServer.close(async () => {
      await disconnectDatabase();
      console.log('[krikbuzz-live-api] server, sockets, and database closed cleanly.');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[krikbuzz-live-api] fatal startup error:', err);
  process.exit(1);
});
