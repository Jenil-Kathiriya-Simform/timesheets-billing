import { Router } from 'express';
import type { Logger } from 'pino';
import { createGetDatabaseHealth, getHealth } from '../controllers/health.controller.js';
import type { DatabaseProbe } from '../db/prisma.js';

export function createHealthRouter(db: DatabaseProbe, logger: Logger): Router {
  const router = Router();
  const ready = createGetDatabaseHealth(db, logger);
  // Liveness: "the process answers". No dependencies, so a database outage never gets the
  // container restarted (a restart cannot fix the database).
  router.get('/', getHealth);
  router.get('/live', getHealth);
  // Readiness: "this instance can serve traffic", i.e. it can reach PostgreSQL.
  router.get('/ready', ready);
  router.get('/db', ready); // original name, kept so existing probes and docs keep working
  return router;
}
