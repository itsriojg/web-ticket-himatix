import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { closeDb } from './database/knex';
import { runExpirySafely } from './modules/pesanan/pesanan.service';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, environment: env.NODE_ENV, appUrl: env.APP_URL },
    'HIMATIX (Web Tiket Exporia) API berjalan',
  );
});

void runExpirySafely();
const expiryTimer = setInterval(() => {
  void runExpirySafely();
}, 60_000);
expiryTimer.unref();

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Menghentikan server...');
  clearInterval(expiryTimer);

  const forceExit = setTimeout(() => {
    logger.error('Shutdown timeout, keluar paksa.');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async () => {
    await closeDb();
    logger.info('Server berhenti dengan bersih.');
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  process.exit(1);
});
