FROM node:24
RUN npm install --global pnpm@12.4.2
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile
RUN NODE_ENV=production HOST=0.0.0.0 PORT=3333 LOG_LEVEL=info \
    APP_KEY=build-only-placeholder-not-a-secret APP_URL=https://build.invalid \
    SESSION_DRIVER=cookie pnpm --filter @vpwa/backend exec node ace codegen && \
    NODE_ENV=production HOST=0.0.0.0 PORT=3333 LOG_LEVEL=info \
    APP_KEY=build-only-placeholder-not-a-secret APP_URL=https://build.invalid \
    SESSION_DRIVER=cookie pnpm --filter @vpwa/backend build
WORKDIR /app/apps/backend/build
USER node
CMD ["node", "bin/server.js"]
