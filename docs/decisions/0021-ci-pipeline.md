# 0021. CI pipeline on GitHub Actions

Status: Accepted (Phase 11 of the 201 track).

## Context
Until now every quality gate (typecheck, lint, tests, build, audit, Docker) ran only when a developer remembered to run it. A check that is not in a pipeline does not exist for the next contributor. The repository already lives on GitHub, and the deployment plan (Vercel and Render, Phase 16) deploys from GitHub, so the pipeline can later gate deployments.

## Decision
- One workflow with five independent jobs (`backend`, `frontend`, `audit`, `e2e`, `docker`) so a failure points at one area and the cheap jobs report fast.
- Jobs call the same npm scripts developers use. The pipeline has no logic of its own, so a red job is reproducible on a laptop.
- The backend and e2e jobs use a real `postgres:14` service, matching Compose and the version the project was developed on. The tests run against a real database on purpose (ADR 0005: the lock lives partly in a database trigger, which mocks cannot test).
- Secrets are generated per run; the repository and GitHub secret store hold none.
- The `docker` job runs the actual packaged product, not just a build: `compose up`, the scripted walkthrough, and the role-separation SQL checks, run after the walkthrough so that `audit_logs` is not empty.
- Dependency policy: audit what ships (`--omit=dev`, plus `--omit=optional` for the backend, matching the production image), fail on high/critical, let Dependabot handle the rest weekly in grouped PRs.
- Image scanning with Trivy (HIGH/CRITICAL, fixable only).

## Alternatives
- **One big job:** simpler YAML, but slow feedback and a vague failure.
- **Mocking Postgres or using SQLite in CI:** faster, but it would not exercise the lock trigger or advisory locks, which are the point of the project.
- **Auditing everything including dev dependencies:** permanently red from tooling that never ships; people stop reading it.
- **Pinning every action to a commit SHA now:** stronger supply-chain protection, but needs a tool or discipline to keep current; deferred (Dependabot already updates Actions).

## Consequences
- The first real run found problems that had been invisible: ten dependency advisories (five in the shipped set, fixed with a non-breaking `npm audit fix`, including Prisma 7.10.0 → 7.10.1), a Prettier violation in `frontend/README.md`, and a racy frontend test (`users.test.tsx`).
- The `e2e` job depends on the runner's Chrome and may be flaky for environmental reasons; it should be made a required check only after it has been green several times.
- GitHub minutes are consumed on every push; the concurrency group cancels superseded runs.
- Branch protection (making the checks binding) is a repository setting that the owner must enable.
