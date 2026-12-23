import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createHttpLogger } from '../src/logging/http-logger.js';
import { createLogger, type LogLevel } from '../src/logging/logger.js';
import { currentRequestId } from '../src/logging/request-context.js';
import { createErrorHandler } from '../src/middleware/error-handler.js';
import { requestContext } from '../src/middleware/request-context.js';
import {
  TEST_PASSWORD,
  createTestPrisma,
  createUnreachablePrisma,
  createUser,
  resetDatabase,
  setCookies,
  testEnv,
} from './helpers.js';

interface LogLine {
  level: string;
  msg: string;
  requestId?: string;
  req?: { id?: string; method?: string; path?: string };
  res?: { statusCode?: number };
  responseTime?: number;
  [key: string]: unknown;
}

/** A logger that writes JSON lines into memory instead of stdout. */
function capture(level: LogLevel = 'debug') {
  const raw: string[] = [];
  const logger = createLogger(level, { write: (line: string) => void raw.push(line) });
  return {
    logger,
    raw,
    text: () => raw.join(''),
    lines: () => raw.map((l) => JSON.parse(l) as LogLine),
  };
}

const prisma = createTestPrisma();
afterAll(() => prisma.$disconnect());
beforeEach(() => resetDatabase(prisma));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('correlation id (X-Request-Id)', () => {
  const log = capture();
  const app = createApp(testEnv, { prisma, logger: log.logger });

  it('generates an id when the caller sends none', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('echoes a well-formed inbound id', async () => {
    const res = await request(app).get('/api/health').set('X-Request-Id', 'trace-abc_123.XYZ');
    expect(res.headers['x-request-id']).toBe('trace-abc_123.XYZ');
  });

  it.each([
    ['too short', 'abc'],
    ['too long', 'a'.repeat(65)],
    ['has spaces', 'abc def ghi jkl'],
    ['has markup', '<script>alert(1)</script>'],
  ])('replaces an inbound id that is %s', async (_name, value) => {
    const res = await request(app).get('/api/health').set('X-Request-Id', value);
    expect(res.headers['x-request-id']).toMatch(UUID);
  });

  it('is present on error responses too, without changing the error body', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers['x-request-id']).toMatch(UUID);
    expect(Object.keys(res.body as object)).toEqual(['error']);
  });

  it('tells concurrent requests apart', async () => {
    const [a, b] = await Promise.all([
      request(app).get('/api/health').set('X-Request-Id', 'request-aaaaaaaa'),
      request(app).get('/api/health').set('X-Request-Id', 'request-bbbbbbbb'),
    ]);
    expect(a.headers['x-request-id']).toBe('request-aaaaaaaa');
    expect(b.headers['x-request-id']).toBe('request-bbbbbbbb');
  });
});

describe('request log line', () => {
  it('is one JSON line with the id, method, path, status and duration', async () => {
    const log = capture();
    const app = createApp(testEnv, { prisma, logger: log.logger });

    const res = await request(app)
      .get('/api/nope?token=sekrit')
      .set('X-Request-Id', 'req-line-0001');

    const line = log.lines().find((l) => l.req?.id === 'req-line-0001');
    expect(line).toBeDefined();
    expect(line).toMatchObject({
      level: 'warn', // 404
      requestId: 'req-line-0001',
      req: { method: 'GET', path: '/api/nope' },
      res: { statusCode: 404 },
    });
    expect(typeof line?.responseTime).toBe('number');
    expect(res.headers['x-request-id']).toBe('req-line-0001');
    // The query string is not logged: it could carry anything.
    expect(log.text()).not.toContain('sekrit');
  });

  it('keeps health probes at debug so they do not drown real traffic at info', async () => {
    const info = capture('info');
    await request(createApp(testEnv, { prisma, logger: info.logger })).get('/api/health/live');
    expect(info.lines()).toHaveLength(0);

    const debug = capture('debug');
    await request(createApp(testEnv, { prisma, logger: debug.logger })).get('/api/health/live');
    expect(debug.lines().map((l) => [l.level, l.req?.path])).toEqual([
      ['debug', '/api/health/live'],
    ]);
  });

  it('logs a 2xx at info', async () => {
    const log = capture('info');
    const user = await createUser(prisma, { email: 'ok@example.com' });
    expect(user.id).toBeTruthy();
    await request(createApp(testEnv, { prisma, logger: log.logger }))
      .post('/api/auth/login')
      .send({ email: 'ok@example.com', password: TEST_PASSWORD });
    expect(log.lines().map((l) => [l.level, l.res?.statusCode])).toEqual([['info', 200]]);
  });
});

describe('secrets never reach the log', () => {
  it('login and refresh: no password, token, cookie or set-cookie value in any line', async () => {
    const log = capture('trace');
    const app = createApp(testEnv, { prisma, logger: log.logger });
    await createUser(prisma, { email: 'secret@example.com' });

    const login = await request(app)
      .post('/api/auth/login')
      .set('Authorization', 'Bearer header-secret-value-123')
      .send({ email: 'secret@example.com', password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    const cookies = setCookies(login);
    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `rt=${cookies['rt']}`)
      .set('Authorization', 'Bearer header-secret-value-123');
    expect(refresh.status).toBe(200);
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'secret@example.com', password: 'Wrong-Password-Attempt-1' });
    expect(wrong.status).toBe(401);

    const output = log.text();
    expect(log.lines().length).toBeGreaterThanOrEqual(3);
    for (const secret of [
      TEST_PASSWORD,
      'Wrong-Password-Attempt-1',
      'header-secret-value-123',
      cookies['at'] ?? 'missing',
      cookies['rt'] ?? 'missing',
      ...Object.values(setCookies(refresh)),
    ]) {
      expect(secret.length).toBeGreaterThan(8);
      expect(output).not.toContain(secret);
    }
  });

  it('redacts secret-named fields if a future log call includes them', () => {
    const log = capture();
    log.logger.info(
      {
        user: { password: 'p-1', token: 't-1' },
        req: { headers: { authorization: 'a-1', cookie: 'c-1' } },
      },
      'accidental',
    );
    for (const secret of ['p-1', 't-1', 'a-1', 'c-1']) expect(log.text()).not.toContain(secret);
    expect(log.text()).toContain('[REDACTED]');
  });
});

describe('unexpected errors', () => {
  function appThatThrows() {
    const log = capture();
    const app = express();
    app.use(requestContext);
    app.use(createHttpLogger(log.logger));
    app.get('/boom', () => {
      throw new Error('internal detail: connection string postgres://x');
    });
    app.use(createErrorHandler({ logErrors: true, logger: log.logger }));
    return { app, log };
  }

  it('logs the cause with the request id and returns a generic 500', async () => {
    const { app, log } = appThatThrows();

    const res = await request(app).get('/boom').set('X-Request-Id', 'req-boom-0001');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    });
    expect(res.headers['x-request-id']).toBe('req-boom-0001');
    const lines = log.lines();
    const errorLine = lines.find((l) => l.msg === 'Unhandled error');
    expect(errorLine?.level).toBe('error');
    expect(errorLine?.requestId).toBe('req-boom-0001');
    expect(JSON.stringify(errorLine?.err)).toContain('internal detail');
    // ...and the request line for the same request is also an error with the same id.
    expect(lines.find((l) => l.res?.statusCode === 500)).toMatchObject({
      level: 'error',
      requestId: 'req-boom-0001',
    });
  });

  it('does not log expected client errors as server errors', async () => {
    const { app, log } = appThatThrows();
    await request(app).post('/boom').send('{bad json').set('Content-Type', 'application/json');
    expect(log.lines().some((l) => l.msg === 'Unhandled error')).toBe(false);
  });
});

describe('request id outside the HTTP layer', () => {
  it('is visible to any code running inside a request (AsyncLocalStorage)', async () => {
    const seen: (string | undefined)[] = [];
    const app = express();
    app.use(requestContext);
    app.get('/ctx', async (_req, res) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen.push(currentRequestId());
      res.sendStatus(204);
    });

    await Promise.all([
      request(app).get('/ctx').set('X-Request-Id', 'ctx-request-01'),
      request(app).get('/ctx').set('X-Request-Id', 'ctx-request-02'),
    ]);

    expect(seen.sort()).toEqual(['ctx-request-01', 'ctx-request-02']);
    expect(currentRequestId()).toBeUndefined(); // nothing leaks outside a request
  });

  it('is attached to log lines written by the readiness probe', async () => {
    const log = capture();
    const unreachable = createUnreachablePrisma();
    const app = createApp(testEnv, { prisma: unreachable, logger: log.logger });

    const res = await request(app).get('/api/health/ready').set('X-Request-Id', 'ready-fail-0001');
    await unreachable.$disconnect();

    expect(res.status).toBe(503);
    const failure = log.lines().find((l) => l.msg === 'Database health check failed');
    expect(failure).toMatchObject({ level: 'error', requestId: 'ready-fail-0001' });
    expect(res.text).not.toContain('ECONNREFUSED');
  });
});

describe('health endpoints', () => {
  const app = createApp(testEnv, { prisma, logger: capture().logger });

  it('live does not touch the database', async () => {
    const unreachable = createUnreachablePrisma();
    const res = await request(createApp(testEnv, { prisma: unreachable })).get('/api/health/live');
    await unreachable.$disconnect();
    expect(res.status).toBe(200);
    expect((res.body as { status: string }).status).toBe('ok');
  });

  it('ready answers 200 when the database is up and 503 when it is not', async () => {
    const up = await request(app).get('/api/health/ready');
    expect(up.status).toBe(200);
    expect(up.body).toEqual({ status: 'ok', database: 'up' });

    const unreachable = createUnreachablePrisma();
    const down = await request(createApp(testEnv, { prisma: unreachable })).get(
      '/api/health/ready',
    );
    await unreachable.$disconnect();
    expect(down.status).toBe(503);
    expect(down.body).toEqual({ status: 'unavailable', database: 'down' });
  });
});

describe('LOG_LEVEL', () => {
  const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', JWT_SECRET: 'x'.repeat(32) };

  it('defaults to info and accepts the pino levels', () => {
    expect(loadEnv(base).LOG_LEVEL).toBe('info');
    expect(loadEnv({ ...base, LOG_LEVEL: 'debug' }).LOG_LEVEL).toBe('debug');
  });

  it('rejects an unknown level at startup', () => {
    expect(() => loadEnv({ ...base, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
  });
});
