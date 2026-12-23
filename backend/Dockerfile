# syntax=docker/dockerfile:1
# Backend image. Stages:
#   build   - full dependencies, generates the Prisma client, compiles TypeScript. Also used (as the
#             `migrate` and `seed` services in docker-compose.yml) because it has the Prisma CLI / tsx.
#   runtime - production dependencies + compiled output only, runs as the unprivileged `node` user.

FROM node:26-bookworm-slim AS build
WORKDIR /app
# The schema, Prisma config and tsconfig must exist before `npm ci` (its postinstall runs
# `prisma generate`, which reads tsconfig.json to choose the import extension: without it the generated
# client imports "./enums.ts" and the compiled output cannot start).
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json tsconfig.build.json ./
RUN npm ci
COPY src ./src
COPY scripts ./scripts
RUN npm run build

FROM node:26-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: the postinstall (`prisma generate`) needs the Prisma CLI, a dev dependency; the
# generated client is already compiled into dist/ by the build stage.
# --omit=optional: npm treats `prisma` as an optional peer of @prisma/client and would install the CLI
# (+ typescript, react-dom...) even with --omit=dev: 344 MB instead of 91 MB (measured).
# The running container only executes `node dist/server.js`; it never needs a package manager. The npm
# bundled in the base image carries its own dependencies (brace-expansion, cross-spawn, ...) that
# Trivy flags as HIGH/CRITICAL; removing npm and corepack removes that attack surface instead of
# suppressing the findings. It is removed in the SAME layer, after the install (otherwise the files
# would still sit in an earlier layer and the image would not shrink). The `build` stage keeps npm:
# the `migrate` and `seed` services need it.
RUN npm ci --omit=dev --omit=optional --ignore-scripts && npm rebuild argon2 && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
       /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
