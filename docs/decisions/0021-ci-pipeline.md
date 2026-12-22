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
- The Docker job's first runs were red, each for a real reason: (1) a Trivy action tag that does not exist (now pinned by commit SHA); (2) HIGH/CRITICAL findings only inside the `npm` bundled in the Node base image, which the runtime never uses, so the backend runtime stage now deletes it; (3) the web image's `nginx-unprivileged:1.27-alpine` base (78 findings), then even the newest `1.30-alpine3.24` still carried 6 nginx CVEs fixed in 1.30.7, which no published image had yet (nginx.org's package trails Alpine's). The web image is therefore built on `alpine:3.24` with Alpine's own patched `nginx` package and our own small `nginx.conf` (non-root, `/tmp` for runtime files). Trade-off: we maintain that config instead of inheriting it; `apk upgrade` runs at build time so a rebuild picks up fixes. (4) the `seed` service was missing `JWT_SECRET`, which its shared environment validation requires.
- The `e2e` job depends on the runner's Chrome and may be flaky for environmental reasons; it should be made a required check only after it has been green several times.
- GitHub minutes are consumed on every push; the concurrency group cancels superseded runs.
- Branch protection (making the checks binding) is a repository setting that the owner must enable.
