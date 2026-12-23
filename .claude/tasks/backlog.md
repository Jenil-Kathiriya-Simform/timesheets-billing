# Backlog

Status values: Todo, In Progress, Blocked, Done. Priority: P0 (critical) – P2. Requirements are "Derived from prompt — original specification unverified."

## Phase 0 — Workspace and Engineering Foundation

### POC-DOC-000 Foundation setup
- **Description**: Inspect workspace, create CLAUDE.md, skills, commands, docs skeletons, backlog, phase status; init Git.
- **Phase**: 0 · **Priority**: P0 · **Dependencies**: none · **Status**: Done (pending phase approval)
- **Acceptance**: structure agreed; instructions and tracking exist; requirements and phase plan documented; nothing overwritten; next phase defined.
- **Tests**: file/structure validation, frontmatter check, git status review.
- **Files**: CLAUDE.md, README.md, .gitignore, `.claude/`, `docs/`, `.claude/tasks/`.

### POC-DOC-001 Verify requirements against original spec
- **Description**: When the original spec is supplied, review it and reconcile `docs/requirements.md`; remove the "unverified" banner only after review.
- **Phase**: any (blocks claiming full coverage) · **Priority**: P0 · **Dependencies**: spec provided by owner · **Status**: Blocked (spec not provided)
- **Acceptance**: each requirement mapped to a spec section; gaps/conflicts listed.
- **Tests**: n/a · **Docs**: docs/requirements.md

## Phase 1 — Backend Foundation
Status: tasks complete, pending phase approval. Phase acceptance (starts, health works, typecheck/lint pass, test passes, no secrets committed, README documents setup) verified — see `phase-status.md`.
- **POC-BE-001** Init backend package, TS strict, ESLint/Prettier. P0. Status: Done. Tests: `npm run typecheck`, `lint`, `format:check` pass.
- **POC-BE-002** Express app, layered folders, Zod env validation, `.env.example`. P0. Deps BE-001. Status: Done. Tests: `tests/env.test.ts`; manual start and invalid-env fail-fast check.
- **POC-BE-003** Central error handling, validation middleware, helmet/CORS. P0. Deps BE-002. Status: Done. Tests: `tests/error-handling.test.ts`.
- **POC-BE-004** Health endpoint + test setup (Vitest + Supertest). P0. Deps BE-003. Status: Done. Tests: `tests/health.test.ts`.
- **POC-BE-005** Backend README (setup/commands). P1. Deps BE-004. Status: Done.

## Phase 2 — PostgreSQL and Prisma
Status: tasks complete, pending phase approval. Owner decisions: restrict + soft-archive deletes; `users.manager_id`; global calendar-month locks; owner created role/databases (`timesheets`, `timesheets_dev`, `timesheets_test`).
- **POC-DB-001** Verify local Postgres connectivity. P0. Status: Done. Evidence: `psql` as role `timesheets` (non-superuser) to both DBs; `GET /api/health/db` returned 200 against the dev DB.
- **POC-DB-002** Configure Prisma 7.10.0 (stable). P0. Status: Done. See ADR 0002.
- **POC-DB-003** Initial schema: users, projects, tasks, time_entries, weekly_submissions, approvals, locked_periods, audit_logs; enums, constraints, indexes. P0. Status: Done.
- **POC-DB-004** Generate/apply migration; DB integration test. P0. Status: Done. Tests: `tests/db/schema.integration.test.ts`; `npm run check` passes (25 tests).
- **POC-DB-005** Document design and pgAdmin 4 inspection. P1. Status: Done (`docs/database-design.md`). The pgAdmin steps were partly exercised with the owner; the final `timesheets` role registration was not observed by me.
- Phase acceptance: Prisma configured, connectivity works, migrations apply, design documented, DB integration test passes — all verified.

## Phase 3 — Authentication and Authorization
Status: tasks complete, pending phase approval. Decisions: cookie sessions + argon2id (ADR 0003); admins do not approve timesheets; out-of-scope records return 404.
- **POC-AUTH-001** Session strategy ADR. P0. Status: Done (`docs/decisions/0003-session-strategy.md`).
- **POC-AUTH-002** Login/logout with password hashing. P0. Status: Done. Tests: `tests/auth.test.ts` (19).
- **POC-AUTH-003** Roles and authentication/authorization middleware. P0. Status: Done. Tests: `tests/authorization.test.ts`.
- **POC-AUTH-004** Ownership and manager-report rules. P0. Status: Done at policy/service level (`src/authorization/*`). Approve/reject HTTP endpoints are Phase 4 (POC-API-005), which must add HTTP-level tests for `assertCanDecideSubmission`.
- **POC-AUTH-005** Authorization negative tests. P0. Status: Done (`authorization.test.ts`, `submission-approval-policy.test.ts`; mutation-checked).
- Phase acceptance: authentication works; protected routes reject anonymous; contributors cannot access others' data; managers limited to direct reports; authorization tests pass — verified (see phase-status.md).

## Phase 4 — Timesheet and Project APIs
Status: tasks complete, pending phase approval. Rules/assumptions: ADR 0004 and `docs/requirements.md` (unverified).
- **POC-API-001** Projects and tasks (admin write, all read, archive instead of delete). P0. Status: Done. Tests: `tests/projects.test.ts`.
- **POC-API-002** Time entry create/list/get/update/delete with billable flag; owner-only mutation. P0. Status: Done. Tests: `tests/time-entries.test.ts`.
- **POC-API-003** Daily/weekly validation and warnings; week summary endpoint. P0. Status: Done. Tests: `time-entries.test.ts`, `timesheet-rules.test.ts`, `dates.test.ts`.
- **POC-API-004** Weekly submission workflow. P0. Status: Done. Tests: `tests/submissions.test.ts`.
- **POC-API-005** Manager approve/reject with HTTP-level authorization tests. P0. Status: Done. Tests: `submissions.test.ts` ("authorization on approve/reject").
- **POC-API-006** Edit-after-submission behavior (freeze; rejected weeks reopen). P0. Status: Done. Tests: `submissions.test.ts`.
- Phase acceptance: contract, validation, ownership and positive/negative tests per endpoint; API docs updated — verified (see phase-status.md). Audit writes deferred to Phase 5 (POC-LOCK-005).

## Phase 5 — Period Locking and Audit Trail
Status: tasks complete, pending phase approval. Policy/assumptions: ADR 0005 and `docs/requirements.md` (unverified).
- **POC-LOCK-001** Lock model and unlock policy (global month; admin-only unlock with reason). P0. Status: Done (ADR 0005).
- **POC-LOCK-002** Service-level enforcement on create/update/delete/move. P0. Status: Done. Tests: `period-lock.test.ts`.
- **POC-LOCK-003** Database trigger (`LK001`) + append-only audit trigger (`LK002`). P0. Status: Done and tested at DB level with raw SQL. Limit: the table-owner role can disable it (documented, verified).
- **POC-LOCK-004** Transactions and concurrency control (shared/exclusive advisory lock per month). P0. Status: Done. Tests: deterministic + randomized races.
- **POC-LOCK-005** Audit trail for submit/approve/reject/lock/unlock + `GET /api/audit-logs`. P0. Status: Done. Tests: `audit.test.ts`.
- **POC-LOCK-006** Required tests (locked create/update/delete, other user's entry, concurrent lock/edit, enforcement layer shown). P0. Status: Done; mutation-checked.
- Phase acceptance verified (see phase-status.md).

## Phase 6 — Reports and Backend Completion
Status: tasks complete, pending phase approval. Assumptions: ADR 0006/0007 and `docs/requirements.md` (unverified).
- **POC-RPT-001** Hours by contributor/project/month via SQL aggregation (`GET /api/reports/hours`). P0. Status: Done. Tests: `reports.test.ts`.
- **POC-RPT-002** Project budget report (`GET /api/reports/project-budgets`, admin-only). P0. Status: Done. Tests: `reports.test.ts`.
- **POC-RPT-003** Time zone policy (ADR 0006) with session- and process-time-zone tests. P0. Status: Done.
- **POC-RPT-004** Indexes from measured query patterns (ADR 0007: no new index; manager-scope query rewrite). P1. Status: Done (EXPLAIN on 600 k rows).
- **POC-RPT-005** Complete API docs and backend review (independent review: 8 findings, all reproduced then fixed). P0. Status: Done. Tests: `review-regressions.test.ts`.
- Phase acceptance verified (see phase-status.md). Open: admin project changes are not audited (not required by any doc).

## Phase 7 — Frontend Foundation
Status: tasks complete, pending phase approval. Decisions: ADR 0008.
- **POC-FE-001** Vite + React + TypeScript (strict), routing, ESLint, Prettier, Vitest + RTL. P0. Status: Done. Tests: `npm run check` (typecheck, lint, format, 48 tests); `npm run build` passes.
- **POC-FE-002** Centralized API client and environment-based API URL (`VITE_API_BASE_URL`, dev proxy). P0. Status: Done. Tests: `api-client.test.ts`, `env.test.ts`, `health-api.test.ts`.
- **POC-FE-003** Loading/error/empty/success states and backend health integration (System status page). P0. Status: Done. Tests: `ui-components.test.tsx`, `useAsync.test.tsx`, `status-page.test.tsx`, `routing.test.tsx`. Real-chain connectivity verified by running both servers.
- **POC-FE-004** Frontend README. P1. Status: Done.
- Phase acceptance verified (see phase-status.md). Not in scope: login, feature screens (Phase 8).

## Phase 8 — Frontend Features
Status: tasks complete, pending phase approval. Decisions: ADR 0009. Each screen runs against the real API (no mock data in the implementation); tests stub `fetch`, and a live contract check plus a real-browser run verified the integration.
- **POC-FE-010** Login, session bootstrap, central 401 handling, route guards, role-aware navigation. P0. Status: Done. Tests: `auth.test.tsx`, `api-client.test.ts`.
- **POC-FE-011** Contributor timesheet: week view, add/edit/delete entries, totals, warnings, frozen/locked mirroring, submission history. P0. Status: Done. Tests: `timesheet.test.tsx`.
- **POC-FE-012** Weekly submission (confirm, status, rejection reason, resubmit). P0. Status: Done. Tests: `timesheet.test.tsx`.
- **POC-FE-013** Manager approval queue and review (approve / reject with required reason). P0. Status: Done. Tests: `approvals.test.tsx`.
- **POC-FE-014** Projects and tasks (everyone reads; admin creates, edits, archives; tasks). P1. Status: Done. Tests: `projects.test.tsx`.
- **POC-FE-015** Finance/admin period locking (lock, unlock with reason). P0. Status: Done. Tests: `periods.test.tsx`.
- **POC-FE-016** Hours reports (contributor / project / month, filters, validation). P1. Status: Done. Tests: `reports.test.tsx`.
- **POC-FE-017** Project budget report. P1. Status: Done. Tests: `budget-report.test.tsx`.
- **POC-FE-018** Loading / validation / empty / error states across screens (AsyncView, stale-while-revalidate, field errors). P1. Status: Done (covered per screen).
- Phase acceptance verified (see phase-status.md). Not built: audit-trail screen, user administration, report export/charts.

## Phase 9 — Integration, Security and Final Quality
Status: tasks complete, pending phase approval. See ADR 0010, `docs/security.md` (Phase 9 section) and `docs/known-limitations.md`.
- **POC-QA-001** End-to-end workflow tests, frontend → backend → database (29 committed Playwright tests). P0. Status: Done.
- **POC-QA-002** Authentication/session/authorization review of the integrated system (independent review + e2e security spec); 7 findings fixed. P0. Status: Done.
- **POC-QA-003** Locked-period write rejection verified through the UI and by direct API calls (create/update/delete/move; admins not exempt; unlock + audit). P0. Status: Done.
- **POC-QA-004** Input validation and error handling review (179-payload live probe: 9 × 500 → 0; central NUL rejection). P0. Status: Done.
- **POC-QA-005** Time-zone and report accuracy (month-boundary data read from +14/−7/−11/UTC browsers; week, report, budget and API agree) and the final full quality run (backend/frontend checks, audits, builds, e2e), diff review and known limitations. P0. Status: Done.
- Phase acceptance verified (see phase-status.md).

## Phase 10 — Delivery and Walkthrough
Status: **delivery artifacts complete; Docker verification Blocked** (no container runtime on the development machine, installing one needs sudo). See ADR 0011, `docs/deployment.md`, `docs/walkthrough.md`.
- **POC-OPS-001** Docker Compose (db + migrate + backend + nginx web + demo seed), Dockerfiles, nginx config, role-separation init. P0. Status: **Blocked** - written and YAML-parsed, but `docker compose up` was never run. Acceptance not met until it is.
- **POC-OPS-002** Environment/secret documentation and clean-setup verification. P0. Status: Done for the local (non-Docker) path - followed `docs/deployment.md` section B literally on a clean copy with fresh databases (see phase-status.md); Docker path unverified.
- **POC-OPS-003** Architecture overview and important design decisions (`docs/architecture.md`, ADR 0011). P1. Status: Done.
- **POC-OPS-004** Walkthrough of the six required scenarios (manual script in `docs/walkthrough.md` + runnable `scripts/walkthrough.sh`, run against a production-mode stack: all outcomes observed). P0. Status: Done.
- **POC-OPS-005** Known limitations and future improvements (`docs/known-limitations.md`). P1. Status: Done.
- Remaining to close the project: run `docker compose config` and `docker compose up --build` on a machine with Docker, run `scripts/walkthrough.sh` against it, run the role-separation checks in `docs/deployment.md`, and fix whatever fails.

---

# 201 track — React to Full Stack 201 (UNT-T55214)

Source: `React-to-Fullstack-201.html` (Stage 1 build, Stage 2 ship and support, Stage 3 design). Plan approved by the owner on 2026-12-22. **Deployment target: Vercel (frontend) + Render (backend and PostgreSQL); no Azure subscription**, so the Azure modules (2.16–2.18) are covered by an "Azure equivalent" mapping in Phase 17, not implemented. Each phase ends with a completion report and waits for approval. Sizes are relative (S/M/L), not estimates.

Deliberately out of scope (no use case in this app; each is recorded with its reason in Phase 17): MongoDB 1.15, Redis caching 1.16, queues 2.8, real-time 2.14, webhooks 2.15, email 2.13, file-import processing 2.12, microservices 3.7, worker threads 1.1, OIDC/Entra 1.9 (no tenant).

## Phase 11 — CI/CD and Security Scanning (S–M) · modules 2.11, 2.6, 2.10
Status: **Complete, awaiting approval** (PR #1, branch `phase-11-ci-cd`). All five jobs green: https://github.com/Jenil-Kathiriya-Simform/timesheets-billing/actions/runs/50998019696. Red runs were observed on the way and each was a real finding (see ADR 0021).
- **POC-CI-001** Backend CI job: Node 22, `postgres:14` service, typecheck, lint, format check, tests, build. P0. Acceptance: job green on GitHub; the same commands pass locally. Status: Done (green on GitHub: typecheck, lint, format, 383 tests, build).
- **POC-CI-002** Frontend CI job: typecheck, lint, format check, unit tests, build. P0. Same acceptance. Status: Done (green on GitHub; 264 tests; also fixed a Prettier violation and a racy test).
- **POC-CI-003** Security job + Dependabot: `npm audit --omit=dev --audit-level=high` for both packages; `.github/dependabot.yml` (npm ×2, Docker ×2, Actions, weekly, grouped). P0. Acceptance: job fails when a high-severity production dependency is present (demonstrated locally: the audit exited 1 on the old lockfiles with 5 shipped-set advisories, 0 after a non-breaking `npm audit fix`, Prisma 7.10.0 → 7.10.1). Status: Done (green on GitHub; the red state was observed locally before the fix).
- **POC-CI-004** Docker job: validate and build both images, Trivy scan (HIGH/CRITICAL, fixable), `docker compose up` from a generated `.env`, health through nginx, demo seed, `scripts/walkthrough.sh`, role-separation SQL checks. Adds the missing root `.env.example`. P0. Acceptance: all steps green on GitHub; then reconcile the "Docker never executed" statements in `phase-status.md`/`known-limitations.md` with the real outcome. Status: Done. Root `.env.example` added. First runs were red and each exposed a real problem: a non-existent Trivy tag, backend image findings (bundled npm removed), 78 then 6 nginx/OS findings (web image rebuilt on Alpine's patched nginx), and the seed service missing `JWT_SECRET`. Green: build, scan, `compose up`, health through nginx, seed, walkthrough, role-separation checks.
- **POC-CI-005** e2e job: Playwright suite (Chrome) against dev servers and a Postgres service; reports uploaded on failure. P1. Status: Done (green on GitHub, 30 tests; fixed Vite binding to IPv4 for runners).
- **POC-CI-006** `docs/ci-cd.md` and ADR 0021 (what runs when, what is pinned, what each job proves, how to read a failure). P1. Status: Done (`docs/ci-cd.md`, `docs/decisions/0021-ci-pipeline.md`).
- Phase acceptance: all six tasks verified on GitHub (green) and red runs observed for real defects. Met.

## Phase 12 — Observability (M) · modules 2.1, 1.4, 2.3 (2.2 reduced)
- **POC-OBS-001** (Done) Structured JSON logging with `pino` + `pino-http`, `LOG_LEVEL` env; no `console.*` left in `backend/src`. P0.
- **POC-OBS-002** (Done) Redaction of authorization, cookies, passwords, tokens; test asserts no secret in log output for login/refresh. P0.
- **POC-OBS-003** (Done) Correlation ID (`X-Request-Id`: accept a valid inbound value or generate; `AsyncLocalStorage`; response header; on every log line). The error JSON shape is unchanged. P0.
- **POC-OBS-004** (Done locally; Docker healthcheck on `ready` awaits the CI Docker job) `/api/health/live` and `/api/health/ready` (existing endpoints kept); Compose healthcheck uses ready. P1.
- **POC-OBS-005** (Done) Basic request metrics **in logs** (duration, status); `prom-client` dropped from the plan because nothing on Render scrapes `/metrics` (ADR records this). P2.
- Docs: `docs/observability.md` (including audit trail versus logs), ADR 0022. New dependencies: `pino`, `pino-http`.
- **Status (2026-12-22):** implemented on branch `phase-12-observability`; backend typecheck, lint, format, 404 tests and build pass locally (21 new tests in `observability.test.ts`). CI result pending. Awaiting approval.

## Phase 13 — Write-Path Correctness (M–L) · modules 1.8, 2.5, 1.13, 1.3
- **POC-DATA-001** Optimistic locking: `version` on `time_entries` (new migration); stale version → 409 `STALE_VERSION`; frontend shows a reload message; parallel-edit test; interaction test with the period-lock trigger. P0.
- **POC-DATA-002** Idempotency keys for create-entry and submit (`idempotency_keys`, written in the same transaction as the write); replay returns the stored response; same key + different body → 422; concurrent duplicate → 409. P0.
- **POC-DATA-003** Audit project, budget, archive and user-administration changes (before/after, append-only). P1.
- **POC-DATA-004** Read-only admin audit view in the frontend. P2.
- Docs: API contract, database design, ADRs 0023–0024. No new dependencies.

## Phase 14 — Resilience and Scale (M–L) · modules 2.4, 2.7, 1.11, 1.6, 1.4
- **POC-PERF-001** Server request/header timeouts, DB `statement_timeout` and `idle_in_transaction_session_timeout`, forced-exit shutdown timer. P0.
- **POC-PERF-002** `PG_POOL_MAX` env with documented sizing; global per-IP rate limiter (existing `express-rate-limit`), stricter on writes; 429 with `Retry-After`. P1.
- **POC-PERF-003** Cursor (keyset) pagination for entries and submissions, replacing the row caps; frontend, OpenAPI and e2e updated; concurrent-insert test. P0.
- **POC-PERF-004** k6 load test on two years of synthetic data, p50/p95/p99 and `EXPLAIN` in `docs/performance.md`; an index only if the plan proves it. P1.
- ADR 0025. No new npm dependencies.

## Phase 15 — Auth Hardening and Scheduled Work (M) · modules 1.9, 2.9
- **POC-AUTH-010** Refresh-token families: reuse of a rotated token revokes the whole family. P0.
- **POC-AUTH-011** "Sign out everywhere", also used after an admin password reset. P1.
- **POC-JOB-001** Cleanup job (expired sessions and idempotency keys) with an in-process timer plus `pg_try_advisory_lock` (no overlap across instances); logs counts. Note: a sleeping Render free instance does not run it. P1.
- ADR 0026. No new dependencies.

## Phase 16 — Deploy to Vercel and Render (M) · modules 2.10, 2.11, 2.17 (equivalent)
- **POC-DEP-001** Render PostgreSQL and backend (existing Dockerfile; `prisma migrate deploy` as pre-deploy; secrets in Render env). P0.
- **POC-DEP-002** Vercel frontend with a `vercel.json` rewrite of `/api/*` to the backend, so the browser stays on ONE origin (cookies, Origin check and `__Host-` prefixes from ADR 0019 stay unchanged). P0.
- **POC-DEP-003** Production configuration (`FRONTEND_URL`, exact `TRUST_PROXY` hop count verified with a real request, `JWT_SECRET`); second DB role for the app if Render allows it, otherwise documented as a limitation. P0.
- **POC-DEP-004** Deploy only after CI passes; `scripts/walkthrough.sh` against the live URL. P0.
- **POC-DEP-005** `docs/deployment-vercel-render.md` runbook (deploy, roll back, rotate secrets, restore a backup, free-tier cold starts and database expiry). P1.

## Phase 17 — Design Documents and 201 Coverage (M, documentation only) · Stage 3, 2.16–2.18 as mapping
- **POC-DES-001** STRIDE threat model with trust boundaries mapped to existing controls. P1.
- **POC-DES-002** Scalability, availability and disaster-recovery analysis from the Phase 14 measurements (RTO/RPO proposals, single points of failure). P1.
- **POC-DES-003** Event-driven / outbox design for approval notifications (design only). P2.
- **POC-DES-004** Azure-equivalent mapping (Render secrets ↔ Key Vault, Render Postgres ↔ Azure Database for PostgreSQL, …), design only. P2.
- **POC-DES-005** 201 module coverage matrix (all modules: done, partial, or skipped with reason and evidence). P0 for the review.

_Phases 1–10 are outlines; each is split into fully specified tasks (dependencies, acceptance criteria, test expectations, docs) when proposed for approval._
