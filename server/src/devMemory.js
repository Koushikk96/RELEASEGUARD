import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { seedDemoData } from './services/seedService.js';
import { logger } from './utils/logger.js';

if (env.isProduction) {
  console.error('Refusing to start in-memory database when NODE_ENV=production.');
  process.exit(1);
}

async function start() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectDatabase(uri);

  if (process.env.AUTO_SEED_DEMO !== 'false') {
    const seeded = await seedDemoData({ reset: true });
    if (!seeded.skipped) {
      logger.info('Seeded demo dataset into ephemeral in-memory MongoDB');
      console.log('\n=== RELEASEGUARD Demo Accounts (In-Memory Session) ===');
      console.log(`Admin:     ${seeded.credentials.admin.email} | ${seeded.credentials.admin.password}`);
      console.log(`Developer: ${seeded.credentials.developer.email} | ${seeded.credentials.developer.password}`);
      console.log(`Viewer:    ${seeded.credentials.viewer.email} | ${seeded.credentials.viewer.password}`);
      console.log('====================================================\n');
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`RELEASEGUARD API (in-memory DB) listening on port ${env.PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      await mongod.stop();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  console.error('Failed to start in-memory server:', err);
  process.exit(1);
});
