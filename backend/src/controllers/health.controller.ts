import type { RequestHandler } from 'express';
import type { Logger } from 'pino';
import type { DatabaseProbe } from '../db/prisma.js';
import { getDatabaseHealth, getHealthStatus } from '../services/health.service.js';

export const getHealth: RequestHandler = (_req, res) => {
  res.status(200).json(getHealthStatus());
};

export function createGetDatabaseHealth(db: DatabaseProbe, logger: Logger): RequestHandler {
  return async (_req, res) => {
    const health = await getDatabaseHealth(db, (error) =>
      logger.error({ err: error }, 'Database health check failed'),
    );
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  };
}
