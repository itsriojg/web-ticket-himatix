import { env } from '../config/env';
import { db, closeDb } from './knex';
import { DEMO_ADMIN_PASSWORD, runDevelopmentSeed } from './seeds/development';

async function main(): Promise<void> {
  if (env.isProduction) {
    process.stderr.write('Seed development tidak boleh dijalankan pada production.\n');
    process.exitCode = 1;
    return;
  }

  await runDevelopmentSeed(db);
  process.stdout.write('Seed development selesai.\n');
  process.stdout.write(`Akun admin (password: ${DEMO_ADMIN_PASSWORD}):\n`);
  process.stdout.write('  admin@himatix.dev   (admin)\n');
  process.stdout.write('  petugas@himatix.dev (petugas scan)\n');
}

main()
  .catch((error) => {
    process.stderr.write(`Seed gagal: ${(error as Error).message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
