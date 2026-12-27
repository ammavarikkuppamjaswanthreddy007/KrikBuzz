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

  httpServer.listen(env.port, () => {
    console.log(
      `[krikbuzz-live-api] listening on http://localhost:${env.port} (${env.nodeEnv}) — SQLite/Prisma ${
        dbReady ? 'CONNECTED' : 'UNAVAILABLE'
      } · WebSockets READY`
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
