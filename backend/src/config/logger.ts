import pino from 'pino';
import { env } from './env';

export const logger = pino({
  level: env.isTest ? 'silent' : env.isProduction ? 'info' : 'debug',
  base: { service: 'himatix-api' },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-order-token"]',
      'res.headers["set-cookie"]',
      'password',
      'passwordHash',
      'captchaAnswer',
    ],
    censor: '[redacted]',
  },
});
