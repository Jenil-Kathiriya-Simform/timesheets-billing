# CI/CD

Workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Dependency updates: [`.github/dependabot.yml`](../.github/dependabot.yml). Decision record: [ADR 0021](decisions/0021-ci-pipeline.md).

Runs on every pull request and on every push to `main`. A newer push to the same branch cancels the older run. All jobs have read-only repository permission.

## What each job proves

| Job | Commands (identical to running them locally) | A red job means |
|-----|----------------------------------------------|-----------------|
| `backend` | `npm run typecheck`, `lint`, `format:check`, `npm test`, `npm run build` in `backend/`, with a `postgres:14` service | a type error, lint or format violation, a failing test (the suite includes the period-lock, authorization and concurrency tests against a real database), or code that does not compile |
| `frontend` | typecheck, lint, format check, `npm test`, `npm run build` in `frontend/` | the same, for the SPA |
| `audit` | `npm audit --omit=dev --audit-level=high` (backend also `--omit=optional`) | a high or critical vulnerability in a dependency that ships to production |
| `e2e` | `npm run e2e` (Playwright, system Chrome) against the dev servers and a Postgres service | a user-visible flow is broken end to end; failure screenshots are uploaded as an artifact |
| `docker` | `docker compose config`, build both images, Trivy scan, `docker compose up`, health through nginx, demo seed, `scripts/walkthrough.sh`, database role-separation checks | the packaged product does not start, an image has a fixable HIGH/CRITICAL vulnerability, the six walkthrough scenarios no longer behave as documented, or the application database role can weaken a lock/audit guard |

## Reproduce a failure locally
```bash
cd backend  && npm run check && npm run build      # `check` = typecheck + lint + format:check + test
cd frontend && npm run check && npm run build
cd backend  && npm audit --omit=dev --omit=optional --audit-level=high
cd frontend && npm audit --omit=dev --audit-level=high
```
`npm run e2e` and the Docker steps are described in `frontend/README.md` and `docs/deployment.md`.

## Secrets
Nothing secret is stored in the repository or in GitHub. Each run generates throwaway values (`openssl rand`) for the CI database, `JWT_SECRET` and the Compose passwords, and they disappear with the runner.

## Choices worth knowing
- **Why the backend audit uses `--omit=optional`:** npm lists the Prisma CLI chain (`prisma` → `@prisma/config` → `effect`, and `mysql2`) as an optional peer of `@prisma/client`. The production image installs with `--omit=dev --omit=optional` (see `backend/Dockerfile`), so those packages are not in what we ship. Auditing the shipped set avoids permanent red for code that never runs in production.
- **Why only `high` and above fail the build:** moderate and low advisories arrive as weekly Dependabot PRs. Blocking every PR on them trains people to ignore the check.
- **Why Trivy uses `ignore-unfixed`:** a vulnerability with no available fix cannot be acted on, so it is reported (not blocking) until a fix exists.
- **Action versions are pinned to major tags** (`@v4`), and Dependabot proposes updates. Pinning to a full commit SHA is stricter against a compromised tag; it is a possible later hardening.

## Branch protection (GitHub settings, not code)
To make the checks binding, protect `main` and require these status checks before merging: `Backend`, `Frontend`, `Dependency audit`, `Docker`, and (once stable) `End-to-end`. This cannot be done from the repository itself.
