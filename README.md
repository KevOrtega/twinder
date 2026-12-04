# Twinder

App de citas estilo Tinder para gente de X, con tono satírico y un algoritmo transparente.

- Diseño: [`docs/superpowers/specs/2026-12-02-twinder-design.md`](docs/superpowers/specs/2026-12-02-twinder-design.md)
- Planes de implementación: [`docs/superpowers/plans/`](docs/superpowers/plans/)
- Deploy en Railway: [`docs/deploy.md`](docs/deploy.md)

## Stack

Monorepo pnpm:

| Paquete | Qué es |
|---|---|
| `apps/api` | NestJS + Drizzle + Postgres (con pgvector) |
| `apps/web` | React + Vite + Tailwind |
| `packages/shared` | Tipos, schemas zod y constantes compartidas |

## Correrlo en local

Requisitos: Node 24 (`.nvmrc`), pnpm 10 y Docker.

1. Creá una app en el [portal de desarrolladores de X](https://developer.x.com):
   - OAuth 2.0, tipo **Web App**
   - Callback URL: `http://localhost:5173/api/auth/x/callback`
2. Configurá las variables:

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

   Completá `SESSION_SECRET`, `X_CLIENT_ID`, `X_CLIENT_SECRET` y `ADMIN_X_USER_IDS`.
3. Levantá Postgres y el S3 local, instalá y migrá:

   ```bash
   docker compose up -d
   pnpm install
   pnpm --filter api db:migrate
   ```

4. Arrancá todo:

   ```bash
   pnpm dev
   ```

   La web queda en http://localhost:5173 y la API en http://localhost:3000. La web le pasa `/api` a la API, así que la cookie de sesión es del mismo origen.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm test` | Tests de todos los paquetes (la base de tests es PGlite, no necesita Docker) |
| `pnpm typecheck` | TypeScript en todo el repo |
| `pnpm lint` | ESLint |
| `pnpm --filter api db:generate` | Genera una migración a partir de `src/db/schema.ts` |

## Cómo contribuir

- Tomá un issue y trabajá en una rama.
- Abrí un PR contra `main`. El CI corre typecheck, lint y tests.
- `main` está protegida: solo se mergea por PR.
