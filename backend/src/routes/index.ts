import { Router } from 'express';
import type { Env } from '../config/env.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Logger } from 'pino';
import { createAuditRouter } from './audit.routes.js';
import { createAuthRouter } from './auth.routes.js';
import { createHealthRouter } from './health.routes.js';
import { createLockedPeriodsRouter } from './locked-periods.routes.js';
import { createProjectsRouter } from './projects.routes.js';
import { createReportsRouter } from './reports.routes.js';
import { createSubmissionsRouter } from './submissions.routes.js';
import { createTimeEntriesRouter } from './time-entries.routes.js';
import { createTimesheetsRouter } from './timesheets.routes.js';
import { createUsersRouter } from './users.routes.js';

export interface AppDependencies {
  prisma: PrismaClient;
  /** Optional so tests can inject a capturing logger; the app builds its own otherwise. */
  logger?: Logger;
}

export function createApiRouter(deps: AppDependencies & { logger: Logger }, env: Env): Router {
  const router = Router();
  router.use('/health', createHealthRouter(deps.prisma, deps.logger));
  router.use('/auth', createAuthRouter(deps.prisma, env));
  router.use('/users', createUsersRouter(deps.prisma));
  router.use('/projects', createProjectsRouter(deps.prisma));
  router.use('/time-entries', createTimeEntriesRouter(deps.prisma));
  router.use('/timesheets', createTimesheetsRouter(deps.prisma));
  router.use('/submissions', createSubmissionsRouter(deps.prisma));
  router.use('/locked-periods', createLockedPeriodsRouter(deps.prisma));
  router.use('/audit-logs', createAuditRouter(deps.prisma));
  router.use('/reports', createReportsRouter(deps.prisma));
  return router;
}
