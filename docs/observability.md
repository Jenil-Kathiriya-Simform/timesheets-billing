# Observability

What the backend tells you about itself, and how to use it. Decisions and alternatives: [ADR 0022](decisions/0022-observability.md).

## Log format
One JSON object per line on stdout. Example (one request):

```json
{"level":"warn","time":"2026-12-22T14:30:01.512Z","service":"timesheets-api","requestId":"3f1c…","req":{"id":"3f1c…","method":"GET","path":"/api/nope"},"res":{"statusCode":404},"responseTime":2,"msg":"GET 404"}
```

| Field | Meaning |
|---|---|
| `level` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` |
| `requestId` | Correlation id of the request; the same value is in the `X-Request-Id` response header |
| `req.method`, `req.path` | Path only: no query string, headers or body |
| `res.statusCode`, `responseTime` | Status and duration in milliseconds: the request metrics |
| `err` | On `Unhandled error` lines: type, message, stack |

Levels: 5xx → `error`, 4xx → `warn`, health probes → `debug`, everything else → `info`. Set `LOG_LEVEL` (default `info`; tests use `silent`).

## Following one request
Every response carries `X-Request-Id`. A support report that includes it maps to the exact lines:

```bash
curl -si http://localhost:8080/api/projects | grep -i x-request-id
docker compose logs backend | grep 3f1c…
```

A caller (or a proxy) may send its own `X-Request-Id`; it is used if it is 8–64 characters of `A-Z a-z 0-9 . _ -`, otherwise a UUID replaces it. The check exists so a client cannot inject newlines into logs or response headers.

## Reading logs locally
```bash
npm run dev | npx pino-pretty                  # human-readable (downloaded on demand, not a dependency)
docker compose logs backend | jq 'select(.level=="error")'
docker compose logs backend | jq 'select(.responseTime > 500) | {path:.req.path, ms:.responseTime}'
```

## What is never logged
Request and response bodies, headers (so no cookies, no `Authorization`), query strings. This is enforced by what the serializer emits, and tested: `backend/tests/observability.test.ts` logs in, refreshes and fails a login, then asserts that no password, access token, refresh token, cookie value or `Authorization` value appears anywhere in the output. `redact` rules additionally censor secret-named fields (`password`, `token`, `refreshToken`, `authorization`, `cookie`, …) one level deep if a future log call includes them.

## Health endpoints
| Endpoint | Question | Depends on DB | Used by |
|---|---|---|---|
| `GET /api/health/live` (alias `/api/health`) | Is the process answering? | No | liveness probes |
| `GET /api/health/ready` (alias `/api/health/db`) | Can this instance serve traffic? | Yes (`SELECT 1`) | Docker healthcheck, CI wait, load balancers, Render health check |

Readiness returns only `up`/`down` to the caller; the underlying error is logged with the request id.

## Audit trail versus logs
| | Audit trail (`audit_logs`) | Application logs |
|---|---|---|
| Purpose | Business record: who changed which hours, who approved, who locked a period | Operations: what the server did, how long it took, what broke |
| Written | In the same database transaction as the change, so it exists if and only if the change does | Best effort, after the fact |
| Integrity | Append-only (trigger `LK002`) | Can be sampled, rotated, lost |
| Retention | Kept with the data | Short, set by the platform |
| Audience | Managers, finance, auditors | Developers, on-call |

Do not use logs to answer "who approved this?", and do not put business data in logs.

## Limits (honest)
- Logs go to stdout only; shipping them to a search tool is the platform's job (Render log streams, a Docker log driver).
- No metrics endpoint or tracing: request counts and latency come from aggregating the `responseTime` lines. Distributed tracing is unnecessary for one service and one database.
- nginx's own access log is separate and does not carry the request id.
