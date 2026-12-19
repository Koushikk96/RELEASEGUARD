import { connectDatabase, disconnectDatabase } from './config/db.js';
import { seedDemoData } from './services/seedService.js';

async function run() {
  const reset = process.argv.includes('--reset');
  await connectDatabase();
  const result = await seedDemoData({ reset });
  if (result.skipped) {
    console.log(`Seed skipped: ${result.reason}. Pass --reset to replace existing data.`);
  } else {
    console.log('RELEASEGUARD demo data seeded successfully.');
    console.log('Demo accounts created (change passwords in production):');
    console.log(`  Admin:     ${result.credentials.admin.email} / ${result.credentials.admin.password}`);
    console.log(`  Developer: ${result.credentials.developer.email} / ${result.credentials.developer.password}`);
    console.log(`  Viewer:    ${result.credentials.viewer.email} / ${result.credentials.viewer.password}`);
  }
  await disconnectDatabase();
}

run().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDatabase();
  process.exit(1);
});
