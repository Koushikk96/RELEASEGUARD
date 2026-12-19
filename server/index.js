import { env } from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { createApp } from './src/app.js';
import { logger } from './src/utils/logger.js';

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`RELEASEGUARD API listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      corsOrigins: env.CLIENT_URLS,
    });
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start RELEASEGUARD server', { error: err.message });
  process.exit(1);
});
