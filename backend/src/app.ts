import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFound } from './middleware/error';
import { ensureStorageDirs } from './utils/storage';
import { healthRouter } from './modules/health/health.routes';
import { acaraRouter, jenisTiketRouter } from './modules/acara/acara.routes';
import { captchaRouter } from './modules/captcha/captcha.routes';
import { pesananRouter, tiketSayaRouter } from './modules/pesanan/pesanan.routes';
import { adminAuthRouter } from './modules/admin/admin-auth.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { scanRouter } from './modules/scan/scan.routes';

export function createApp(): express.Express {
  ensureStorageDirs();
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Order-Token'],
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(
    pinoHttp({
      logger,
      autoLogging: !env.isTest,
    }),
  );

  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/acara', acaraRouter);
  app.use('/api/v1/jenis-tiket', jenisTiketRouter);
  app.use('/api/v1/captcha', captchaRouter);
  app.use('/api/v1/pesanan', pesananRouter);
  app.use('/api/v1/tiket-saya', tiketSayaRouter);
  app.use('/api/v1/admin/auth', adminAuthRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/scan', scanRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
