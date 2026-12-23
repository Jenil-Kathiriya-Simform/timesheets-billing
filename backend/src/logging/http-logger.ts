import type { IncomingMessage } from 'node:http';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

const HEALTH_PREFIX = '/api/health';

/** Express rewrites `req.url` inside mounted routers; `originalUrl` is always the full path. */
type ExpressIncoming = IncomingMessage & { id?: unknown; originalUrl?: string };
const fullUrl = (req: ExpressIncoming): string => req.originalUrl ?? req.url ?? '';

/**
 * One structured line per request, with status and duration (`responseTime`, ms): these lines are
 * the project's request metrics (ADR 0022). Serializers choose the fields explicitly, so request
 * headers (cookies, Authorization), query strings and bodies can never reach the log.
 */
export function createHttpLogger(logger: Logger) {
  return pinoHttp({
    logger,
    // The id was already decided by the request-context middleware.
    genReqId: (_req, res) => String(res.getHeader('X-Request-Id') ?? ''),
    customProps: (req) => ({ requestId: req.id }),
    serializers: {
      req: (req: ExpressIncoming) => ({
        id: req.id,
        method: req.method,
        path: fullUrl(req).split('?')[0],
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      // Orchestrator probes every few seconds would drown the real traffic.
      if (fullUrl(req).startsWith(HEALTH_PREFIX)) return 'debug';
      return 'info';
    },
    customSuccessMessage: (req, res) => `${req.method} ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${res.statusCode}`,
  });
}
