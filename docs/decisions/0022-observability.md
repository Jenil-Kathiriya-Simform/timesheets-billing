# 0022. Observability: structured logs, request ids, health split

Status: Accepted (Phase 12 of the 201 track).

## Context
The backend logged with `console.log` and `console.error(err)`: free text, no level, no way to tie a log line to the request that caused it, and a stack trace per error with nothing around it. When a user reports "it failed at 14:03", nobody could find the matching line. The health endpoints also mixed two questions: "is the process alive" and "can it reach the database".

## Decision
- **pino + pino-http**, JSON lines on stdout (the twelve-factor way: the platform collects stdout; Render and Docker both do). `LOG_LEVEL` is validated at startup like every other setting.
- **Correlation id.** `X-Request-Id`: a caller-supplied value is accepted only if it matches `[A-Za-z0-9._-]{8,64}` (otherwise a UUID is generated), is returned on every response, and is carried to every log line through `AsyncLocalStorage`, so services never need an id parameter. The error JSON shape is unchanged; the id is a header.
- **What is logged is chosen, not filtered.** The request serializer emits only id, method and path (no query string, no headers, no body). `redact` paths for authorization, cookies, passwords and tokens remain as defence in depth, not as the main control: a deny-list protects only against the names you thought of.
- **Request metrics live in the logs.** The completion line carries status and `responseTime` (ms). Levels: 5xx `error`, 4xx `warn`, health probes `debug`, everything else `info`.
- **Health split.** `/api/health/live` (no dependencies) and `/api/health/ready` (database). The old `/api/health` and `/api/health/db` stay as aliases so nothing breaks. The container healthcheck and the CI wait use `ready`.
- **Lint rule** `no-console` for `backend/src`, so the old habit cannot return unnoticed.

## Alternatives
- **`prom-client` and a `/metrics` endpoint:** dropped. Nothing on the planned host (Render free tier) scrapes it; an endpoint nobody reads is attack surface and upkeep. The log lines carry the same status and duration data and can be aggregated by any log tool.
- **winston/bunyan:** pino is the fastest, JSON by default and the one with first-class redaction.
- **`pino-pretty` for development:** one more dependency for something `npx pino-pretty` does on demand (see `docs/observability.md`).
- **Passing the request id as a function argument:** noisy; every service signature would change. `AsyncLocalStorage` is built into Node.
- **Liveness that checks the database:** a database outage would make the orchestrator restart healthy API processes, which cannot help and hides the real fault.

## Consequences
- Two new runtime dependencies (`pino`, `pino-http`); no new infrastructure.
- Logs are now an interface: field names (`requestId`, `req.path`, `res.statusCode`, `responseTime`, `msg`) should be changed deliberately.
- The audit trail is **not** replaced by logs: see `docs/observability.md` (audit rows are durable business records written in the transaction; logs are operational, may be sampled, rotated or lost).
- One real bug was caught by the new tests while building this: Express rewrites `req.url` inside mounted routers, so the logger uses `originalUrl`.
