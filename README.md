# Running Lilac

Requires Node.js 24, pnpm 12.4.2, and Docker Compose with Docker running.
Run from the repository root.

1. Install dependencies:
   ```sh
   pnpm install --frozen-lockfile
   pnpm --dir apps/frontend/src-pwa install --frozen-lockfile
   ```
2. Generate missing local backend environment values and keys:
   ```sh
   pnpm env:dev
   ```
3. Start PostgreSQL and wait until it accepts connections:
   ```sh
   docker compose up -d db
   docker compose exec db pg_isready -U postgres -d postgres
   ```
4. Generate files and migrate:
   ```sh
   pnpm --filter @vpwa/backend exec node ace codegen
   pnpm --filter @vpwa/backend exec node ace migration:run
   pnpm --filter @vpwa/frontend exec quasar prepare
   ```
5. Optionally seed demo accounts, channels, and message history (development only):
   ```sh
   pnpm --filter @vpwa/backend exec node ace db:seed
   ```
   Demo login: `john@example.com` / `delicateflower`. Repeating seeding adds more messages.
6. Start the app and open **http://localhost:9200**:
   ```sh
   pnpm dev:pwa
   ```
   Use `pnpm dev` instead for SPA mode without Web Push at **http://localhost:9000**.

Existing databases must match the credentials in `apps/backend/.env`.
Stop dev servers with Ctrl+C and the database with `docker compose stop db`.
