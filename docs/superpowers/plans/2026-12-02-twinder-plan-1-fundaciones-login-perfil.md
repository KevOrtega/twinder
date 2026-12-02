# Twinder — Plan 1: Fundaciones, login con X y perfil

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Al terminar este plan, un usuario entra con su cuenta de X, completa su perfil (datos, fotos, bio, ubicación) y lo puede editar. Todo corre en local y tiene tests.

**Architecture:**

- Monorepo pnpm con tres paquetes: `apps/api` (NestJS), `apps/web` (React + Vite) y `packages/shared` (tipos, schemas zod y constantes compartidas).
- La API expone todo bajo el prefijo `/api`. La web y la API se sirven desde el **mismo origen**:
  - en desarrollo, con el proxy de Vite;
  - en producción, la web hace de reverse proxy de `/api` (lo arma el plan 4).
  - Así la cookie de sesión es first-party.
- El OAuth de X se implementa a mano (Authorization Code + PKCE) con `fetch` inyectable, para poder testearlo sin red.
- Las sesiones se guardan en Postgres y se identifican con una cookie httpOnly.

**Tech Stack:**

- Node 24 LTS, pnpm 10, TypeScript estricto
- NestJS 11, Drizzle ORM + drizzle-kit, Postgres 17 con pgvector, PGlite (tests)
- zod
- React 19, Vite, react-router, TanStack Query, Tailwind CSS 4
- Vitest, Testing Library, supertest
- sharp, @aws-sdk/client-s3

Versiones: usar la última estable de cada una al momento de scaffoldear y fijarlas con el lockfile.

**Spec:** `docs/superpowers/specs/2026-12-02-twinder-design.md`

## Hoja de ruta (planes)

| Plan | Contenido | Resultado |
|---|---|---|
| **1 (este)** | Monorepo, base de datos, login con X, sesión, perfil, fotos, onboarding web | Se puede entrar y armar el perfil |
| 2 | Mazo (filtros y orden), swipes, match, elo con historial, chicanas, pantallas de swipe, matches y elo | El loop principal funciona |
| 3 | Bloquear y reportar, panel admin, moderación real de fotos, verificación con selfie | La app es segura para gente real |
| 4 | Compartir en X con imágenes OG, deploy en Railway (staging y producción), reverse proxy, CI de deploy | Está online |

Cada plan siguiente se escribe al terminar el anterior, partiendo del código real.

## Global Constraints

- Login **solo** con OAuth 2.0 de X. Endpoints de X permitidos: authorize, token y `GET /2/users/me`. Nada más de la API de X.
- Scopes de OAuth: `users.read tweet.read` (X exige `tweet.read` para leer `users/me`). Sin `offline.access`: no se guardan tokens de X después del login.
- Prefijo global de la API: `/api`. Callback de OAuth: `${WEB_ORIGIN}/api/auth/x/callback`.
- Cookie de sesión: `twinder_session`, httpOnly, `SameSite=Lax`, `Secure` en producción, 30 días.
- Postgres con la extensión `vector` habilitada desde la primera migración. Ninguna columna `vector` en la v1.
- Edad mínima: **18**, calculada a partir de la fecha de nacimiento en la zona `America/Argentina/Buenos_Aires`.
- Géneros: `man`, `woman`, `nonbinary`. `interestedIn` es una lista no vacía de esos valores.
- Fotos: de 1 a 6 por usuario. Se aceptan JPEG, PNG y WebP de hasta 10 MB. Se re-encodean a WebP con un lado máximo de 1600 px y **sin metadatos EXIF**.
- La ubicación se guarda redondeada a 2 decimales (~1 km) más el nombre de la ciudad. Nunca se guardan las coordenadas exactas.
- Elo inicial: **1000**. `eloPublic` es `false` por defecto.
- Admins: los `x_user_id` listados en la variable `ADMIN_X_USER_IDS` (separados por coma) reciben `role = 'admin'` en cada login.
- Textos de la interfaz en español rioplatense. Identificadores de código en inglés.
- Prohibido: cualquier lógica o texto que puntúe el aspecto físico o se refiera a rasgos de la persona (ver anti-objetivos del spec).

## Review Focus

1. **El usuario cancela en X** (callback con `error=access_denied`). Tiene que volver a la landing con un mensaje, sin un 500 y sin crear la sesión. → Task 5
2. **`state` ausente, vencido o distinto** en el callback. Se responde con una redirección a la landing con error, sin sesión y sin llamar al token endpoint de X. → Task 5
3. **Re-login de un usuario existente que cambió su @ en X.** Se actualiza la misma fila, sin duplicados, y no se pisan su bio ni sus fotos de Twinder. → Task 5
4. **Borde de los 18 años.** Quien cumple 18 hoy (hora argentina) entra. Quien los cumple mañana, no. → Task 3
5. **Borrar la única foto** de un perfil completo. Se rechaza con 409, porque el perfil quedaría inválido. → Task 7

---

### Task 1: Scaffold del monorepo con CI

**Files:**
- Create:
  - `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.nvmrc`, `.editorconfig`
  - `docker-compose.yml`
  - `.github/workflows/ci.yml`
  - `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`
  - `apps/api/` (scaffold de Nest con `src/main.ts`, `src/app.module.ts`, `src/health/health.controller.ts`)
  - `apps/web/` (scaffold de Vite React TS)
- Test:
  - `apps/api/test/health.e2e.test.ts`
  - `apps/web/src/App.test.tsx`

**Interfaces:**
- Produces:
  - Scripts de la raíz: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm dev` (levanta la api en :3000 y la web en :5173).
  - `GET /api/health` → `200 { "status": "ok" }`.
  - El paquete `@twinder/shared` se puede importar desde las dos apps.

- [ ] **Step 1:** Crear el workspace raíz.
  - `pnpm-workspace.yaml` con `apps/*` y `packages/*`.
  - `tsconfig.base.json` con `strict: true`.
  - `.nvmrc` con `24`.
  - `docker-compose.yml` con el servicio `db`: imagen `pgvector/pgvector:pg17`, puerto 5432, user/password/db `twinder`.
- [ ] **Step 2:** Generar `apps/api` con Nest CLI.
  - Reemplazar Jest por Vitest (`unplugin-swc` para los decoradores).
  - Fijar `app.setGlobalPrefix('api')` en `main.ts`.
- [ ] **Step 3:** Escribir el test que falla, `apps/api/test/health.e2e.test.ts`. Levanta la app con `Test.createTestingModule` y espera que `GET /api/health` devuelva 200 y `{ status: 'ok' }`.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: FAIL, 404.
- [ ] **Step 5:** Implementar `HealthController` y correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 6:** Generar `apps/web` con Vite (react-ts).
  - Agregar Vitest + Testing Library + jsdom.
  - Agregar el proxy de Vite `'/api' → 'http://localhost:3000'`.
  - Copiar `docs/assets/logo.png` a `apps/web/public/logo.png`.
  - Test `App.test.tsx`: renderiza `<App />` y encuentra `img` con `alt="Twinder"`.
- [ ] **Step 7:** Correr `pnpm test && pnpm typecheck` en la raíz. Esperado: todo PASS.
- [ ] **Step 8:** CI en `.github/workflows/ci.yml`, que corre en `pull_request` y en push a `main`:
  - setup de pnpm y Node desde `.nvmrc`
  - `pnpm install --frozen-lockfile`
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
- [ ] **Step 9:** Commit con `chore: scaffold monorepo (api, web, shared) with CI`.

---

### Task 2: Base de datos, configuración y helper de tests

**Files:**
- Create:
  - `apps/api/src/config/env.ts`
  - `apps/api/src/db/schema.ts`
  - `apps/api/src/db/db.module.ts`
  - `apps/api/drizzle.config.ts`
  - `apps/api/drizzle/0000_init.sql` (generada, con `CREATE EXTENSION IF NOT EXISTS vector;` agregado a mano al inicio)
  - `apps/api/test/support/test-db.ts`
- Test:
  - `apps/api/test/db.test.ts`
  - `apps/api/test/env.test.ts`

**Interfaces:**
- Produces:
  - `loadEnv(source: Record<string, string | undefined>): Env`. Hace un parse con zod y tira un error que lista las variables faltantes.
  - `Env`: `{ NODE_ENV, PORT, DATABASE_URL, SESSION_SECRET (min 32), WEB_ORIGIN, X_CLIENT_ID, X_CLIENT_SECRET, ADMIN_X_USER_IDS: string[], S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY }`.
  - Token de inyección `DB` (de tipo `Database = PgDatabase<..., typeof schema>`), provisto por `DbModule.forRoot()` con `node-postgres`.
  - `createTestDb(): Promise<{ db: Database; close(): Promise<void> }>`. Usa PGlite con la extensión `vector` y aplica las migraciones de `apps/api/drizzle`.
  - Tablas en `schema.ts`:
    - **`users`**
      - `id` (uuid pk, default random), `xUserId` (text, único), `xUsername`, `xName`, `xProfileImageUrl` (nullable)
      - `birthdate` (date, nullable), `gender` (enum `gender`, nullable), `interestedIn` (`gender[]`, default `{}`), `bio` (text, nullable)
      - `lat`, `lng` (numeric(5,2), nullable), `city` (text, nullable)
      - `maxDistanceKm` (int, default 50), `ageMin` (int, default 18), `ageMax` (int, default 99)
      - `elo` (int, default 1000), `eloPublic` (bool, default false)
      - `verifiedAt` (timestamptz, nullable), `lastActiveAt` (timestamptz, default now)
      - `status` (enum `active|suspended`, default active), `role` (enum `user|admin`, default user)
      - `createdAt`, `updatedAt`
    - **`sessions`**: `id` (text pk, 32 bytes random en base64url), `userId` (fk a users, cascade), `expiresAt`, `createdAt`.
    - **`photos`**: `id` (uuid pk), `userId` (fk, cascade), `storageKey`, `position` (int 1–6), `moderationStatus` (enum `pending|approved|rejected`, default pending), `createdAt`. Único (`userId`, `position`).

- [ ] **Step 1:** Escribir los tests que fallan:
  - `env.test.ts`:
    - `loadEnv({})` tira un error que menciona `DATABASE_URL` y `X_CLIENT_ID`.
    - `ADMIN_X_USER_IDS: "1, 2"` → `['1','2']`.
  - `db.test.ts`:
    - después de `createTestDb()`, `select extname from pg_extension where extname='vector'` devuelve 1 fila;
    - insertar dos `users` con el mismo `xUserId` tira una violación de unicidad.
- [ ] **Step 2:** Correr `pnpm --filter api test`. Esperado: FAIL, porque los módulos no existen.
- [ ] **Step 3:** Implementar `env.ts`, `schema.ts` y `db.module.ts`.
  - Generar la migración con `pnpm --filter api drizzle-kit generate`.
  - Agregar la línea de la extensión al inicio de `0000_init.sql`.
  - Implementar `test-db.ts`.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Agregar el script `db:migrate` (drizzle-kit migrate). Verificar contra docker con `docker compose up -d db && pnpm --filter api db:migrate`. Esperado: termina sin errores.
- [ ] **Step 6:** Commit con `feat(api): database schema, env config and test db helper`.

---

### Task 3: Schemas compartidos de perfil

**Files:**
- Create:
  - `packages/shared/src/profile.ts`
  - `packages/shared/src/cities.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/src/profile.test.ts`

**Interfaces:**
- Produces:
  - `GENDERS = ['man','woman','nonbinary'] as const`
  - `type Gender`
  - `ageOn(birthdate: string /* YYYY-MM-DD */, now: Date): number`, con la fecha "hoy" en `America/Argentina/Buenos_Aires`.
  - `profileUpdateSchema` (zod), todos los campos opcionales:
    - `birthdate`: edad ≥ 18 con `ageOn(..., new Date())`
    - `gender`
    - `interestedIn`: lista de 1 a 3 géneros, sin repetidos
    - `bio`: máx. 500 caracteres, trim
    - `maxDistanceKm`: entero entre 1 y 160
    - `ageMin`, `ageMax`: enteros entre 18 y 99, con `ageMin ≤ ageMax` cuando vienen los dos
    - `location`: o `{ lat: [-90,90], lng: [-180,180] }`, o `{ cityId: string }` que exista en `CITIES`
  - `type ProfileUpdate = z.infer<typeof profileUpdateSchema>`
  - `CITIES: { id: string; name: string; lat: number; lng: number }[]`. Contiene CABA y las capitales de las 23 provincias, con `id` en kebab-case (ej. `caba`, `cordoba`).
  - `roundCoord(n: number): number`: redondea a 2 decimales.
  - `type MeResponse`:
    - `{ id, xUsername, xName, birthdate, gender, interestedIn, bio, city, maxDistanceKm, ageMin, ageMax, elo, eloPublic, verified: boolean, role, photos: { id, url, position }[], profileComplete: boolean }`
    - `profileComplete` = hay `birthdate`, `gender`, `interestedIn` no vacío, `city` y al menos 1 foto.

- [ ] **Step 1:** Escribir los tests que fallan en `profile.test.ts`:
  - `ageOn('2008-12-02', new Date('2026-12-02T12:00:00-03:00')) === 18`
  - `ageOn('2008-12-03', new Date('2026-12-02T23:30:00-03:00')) === 17`
  - **`ageOn('2008-12-03', new Date('2026-12-03T02:30:00Z')) === 17`**: en UTC ya es 3, pero en Buenos Aires todavía es el 2.
  - `profileUpdateSchema` rechaza:
    - `{ ageMin: 30, ageMax: 25 }`
    - `{ interestedIn: [] }`
    - `{ bio: 'x'.repeat(501) }`
    - `{ location: { cityId: 'narnia' } }`
  - `profileUpdateSchema` acepta `{ location: { cityId: 'caba' } }`.
  - `roundCoord(-34.603722) === -34.6`
- [ ] **Step 2:** Correr `pnpm --filter @twinder/shared test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `profile.ts` y `cities.ts`. Para `ageOn`, obtener la fecha local con `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })` y comparar año, mes y día.
- [ ] **Step 4:** Correr `pnpm --filter @twinder/shared test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(shared): profile schemas, age calc and city list`.

---

### Task 4: Cliente OAuth de X (PKCE)

**Files:**
- Create:
  - `apps/api/src/auth/x-oauth.client.ts`
  - `apps/api/src/auth/pkce.ts`
- Test:
  - `apps/api/test/auth/x-oauth.client.test.ts`
  - `apps/api/test/auth/pkce.test.ts`

**Interfaces:**
- Produces:
  - `createPkcePair(): { verifier: string; challenge: string }`: verifier de 64 caracteres base64url y challenge `S256`.
  - `createState(): string`: 32 bytes aleatorios en base64url.
  - Clase inyectable `XOAuthClient`, con el constructor `(env: Env, fetchFn: typeof fetch = fetch)`:
    - `authorizeUrl(state: string, challenge: string): string`
      - base: `https://x.com/i/oauth2/authorize`
      - params: `response_type=code`, `client_id`, `redirect_uri=${WEB_ORIGIN}/api/auth/x/callback`, `scope=users.read tweet.read`, `state`, `code_challenge`, `code_challenge_method=S256`
    - `exchangeCode(code: string, verifier: string): Promise<string /* access token */>`
      - `POST https://api.x.com/2/oauth2/token`, form-urlencoded con Basic auth (`client_id:client_secret`)
      - body: `grant_type=authorization_code`, `code`, `redirect_uri`, `code_verifier`
    - `fetchMe(accessToken: string): Promise<XProfile>`
      - `GET https://api.x.com/2/users/me?user.fields=profile_image_url,description`
    - `XProfile = { id: string; username: string; name: string; profileImageUrl: string | null; description: string | null }`
    - Si alguna respuesta de X no es 2xx, tira `XOAuthError` con el status.

- [ ] **Step 1:** Escribir los tests que fallan:
  - `pkce.test.ts`: el challenge de un verifier conocido coincide con el vector de prueba de RFC 7636 (`dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk` → `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`).
  - `x-oauth.client.test.ts`, con un `fetchFn` falso:
    - la URL de authorize contiene todos los params, con `redirect_uri` codificado;
    - `exchangeCode` manda `Authorization: Basic base64(id:secret)` y el body esperado, y devuelve `access_token`;
    - `fetchMe` mapea `data.profile_image_url → profileImageUrl` y `data.description → description`;
    - una respuesta 401 tira `XOAuthError`.
- [ ] **Step 2:** Correr `pnpm --filter api test auth`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `pkce.ts` (con `crypto.randomBytes` y `createHash('sha256')`) y `x-oauth.client.ts`.
- [ ] **Step 4:** Correr `pnpm --filter api test auth`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): X OAuth 2.0 PKCE client`.

---

### Task 5: Flujo de login, sesiones y `/api/me`

**Files:**
- Create:
  - `apps/api/src/auth/auth.controller.ts`, `auth.service.ts`, `session.service.ts`
  - `apps/api/src/auth/session.guard.ts`, `current-user.decorator.ts`, `auth.module.ts`
  - `apps/api/src/users/users.service.ts`, `users.controller.ts`, `users.module.ts`
- Test: `apps/api/test/auth/auth-flow.e2e.test.ts`

**Interfaces:**
- Consumes: `XOAuthClient`, `createPkcePair`, `createState`, `DB`, `Env`, `MeResponse`
- Produces:
  - `GET /api/auth/x`:
    - genera `state` y PKCE;
    - guarda `{ state, verifier }` en la cookie firmada `twinder_oauth` (httpOnly, 10 minutos, `SameSite=Lax`);
    - responde `302` a `authorizeUrl`.
  - `GET /api/auth/x/callback?code&state | ?error`:
    - con `error`, sin `twinder_oauth` o con `state` distinto: `302` a `${WEB_ORIGIN}/?login_error=1`, sin sesión y **sin llamar a `exchangeCode`**;
    - si sale bien:
      - `UsersService.upsertFromX(profile)` y `SessionService.create(userId)`;
      - setea `twinder_session` y borra `twinder_oauth`;
      - `302` a `${WEB_ORIGIN}/onboarding` si el perfil está incompleto, o a `${WEB_ORIGIN}/app` si está completo.
  - `POST /api/auth/logout`: borra la sesión en la base y la cookie, y responde `204`.
  - `UsersService.upsertFromX(p: XProfile): Promise<User>`:
    - en el insert setea `xUserId`, `xUsername`, `xName`, `xProfileImageUrl` y `bio = p.description`;
    - en el update **solo** actualiza `xUsername`, `xName` y `xProfileImageUrl`;
    - en los dos casos setea `role = 'admin'` si `p.id ∈ ADMIN_X_USER_IDS` y `lastActiveAt = now()`.
  - `SessionService`:
    - `create(userId): Promise<string>`
    - `resolve(id): Promise<User | null>`: ignora sesiones vencidas y usuarios `suspended`, y actualiza `lastActiveAt`.
    - `destroy(id)`
  - `SessionGuard`: lee `twinder_session`. Si la sesión no es válida, responde `401 { "error": "unauthenticated" }`. `@CurrentUser()` inyecta el `User`.
  - `GET /api/me` (con guard): devuelve `MeResponse`. Las URLs de fotos salen de `StorageService.signedUrl` (Task 7); hasta entonces, `photos: []`.
  - El `XOAuthClient` se inyecta por token, así los tests lo reemplazan por un fake.

- [ ] **Step 1:** Escribir los tests que fallan en `auth-flow.e2e.test.ts`. Usan supertest, `createTestDb()` y un `XOAuthClient` falso:
  - `GET /api/auth/x` responde 302 a `x.com/i/oauth2/authorize` y setea la cookie `twinder_oauth`.
  - El flujo feliz (iniciar, luego callback con el `state` de la cookie) responde 302 a `/onboarding`, setea `twinder_session` y crea 1 fila en `users` con `elo = 1000` y `bio` igual a la description de X.
  - `?error=access_denied` → 302 a `/?login_error=1`, sin `twinder_session` y con `exchangeCode` llamado 0 veces.
  - Un `state` distinto al de la cookie → mismo resultado del caso anterior.
  - Sin la cookie `twinder_oauth` → mismo resultado del caso anterior.
  - Re-login del mismo `id` de X con otro `username`: sigue habiendo 1 fila, con el `xUsername` nuevo. La `bio` editada previamente a `"mi bio"` se mantiene.
  - Un id listado en `ADMIN_X_USER_IDS` → `role = 'admin'`.
  - `GET /api/me` sin cookie → 401. Con cookie → 200, con `profileComplete: false`.
  - Una sesión con `expiresAt` en el pasado → 401.
  - `POST /api/auth/logout` → 204, y después `GET /api/me` → 401.
- [ ] **Step 2:** Correr `pnpm --filter api test auth-flow`. Esperado: FAIL.
- [ ] **Step 3:** Implementar los archivos listados.
  - Cookies firmadas con `cookie-parser` usando `SESSION_SECRET`.
  - Sesiones de 30 días.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): X login flow, sessions and /api/me`.

---

### Task 6: Edición de perfil

**Files:**
- Modify:
  - `apps/api/src/users/users.controller.ts`
  - `apps/api/src/users/users.service.ts`
- Test: `apps/api/test/users/profile-update.e2e.test.ts`

**Interfaces:**
- Consumes: `profileUpdateSchema`, `CITIES`, `roundCoord`, `SessionGuard`
- Produces:
  - `PATCH /api/me` (con guard):
    - valida el body con `profileUpdateSchema`; si falla, responde `400 { error: 'validation', issues }`;
    - si viene `location`:
      - con `{lat,lng}`, guarda `roundCoord` de cada una y `city` = el nombre de la ciudad de `CITIES` más cercana (distancia haversine);
      - con `{cityId}`, guarda las coordenadas y el nombre de esa ciudad;
    - responde `200 MeResponse`.
  - `PATCH /api/me/elo-visibility` con `{ public: boolean }` → `200 MeResponse`.

- [ ] **Step 1:** Escribir los tests que fallan:
  - Un body completo y válido → 200. El `GET /api/me` siguiente refleja los cambios. `profileComplete` sigue en `false` sin fotos.
  - Con `location: { lat: -34.603722, lng: -58.381592 }`, la fila guarda `lat = -34.60`, `lng = -58.38` y `city = 'Ciudad Autónoma de Buenos Aires'`.
  - Con `location: { cityId: 'cordoba' }`, se guardan la ciudad y las coordenadas de Córdoba.
  - Una `birthdate` de alguien de 17 años → 400, y en `issues` aparece `birthdate`.
  - Un campo desconocido como `elo: 3000` → 400. El schema es `.strict()`, así nadie puede editar su propio elo.
  - `PATCH /api/me/elo-visibility { public: true }` → `eloPublic: true`.
- [ ] **Step 2:** Correr `pnpm --filter api test profile-update`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Aplicar `.strict()` al schema (en `packages/shared`) y volver a correr el test de shared.
- [ ] **Step 4:** Correr `pnpm test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): profile update and elo visibility`.

---

### Task 7: Fotos (subida, orden, borrado, importar de X)

**Files:**
- Create:
  - `apps/api/src/photos/storage.service.ts` (interfaz y la implementación S3)
  - `apps/api/src/photos/image-processor.ts`
  - `apps/api/src/photos/moderation.service.ts`
  - `apps/api/src/photos/photos.controller.ts`, `photos.service.ts`, `photos.module.ts`
  - `apps/api/test/support/fake-storage.ts`
  - `apps/api/test/fixtures/with-exif.jpg` (JPEG chico con EXIF y GPS)
- Test:
  - `apps/api/test/photos/photos.e2e.test.ts`
  - `apps/api/test/photos/image-processor.test.ts`

**Interfaces:**
- Produces:
  - `StorageService` (token `STORAGE`):
    - `put(key: string, body: Buffer, contentType: string): Promise<void>`
    - `delete(key: string): Promise<void>`
    - `signedUrl(key: string, ttlSeconds = 3600): Promise<string>`
    - Implementación `S3StorageService` con `@aws-sdk/client-s3` y `s3-request-presigner`, usando `forcePathStyle: true`.
  - `processImage(input: Buffer): Promise<Buffer>`: con sharp, `.rotate()` (aplica la orientación EXIF), resize para que el lado mayor no pase de 1600 px y salida WebP calidad 82. Sharp no copia los metadatos por defecto.
  - `ModerationService` (token `MODERATION`):
    - `review(image: Buffer): Promise<'approved' | 'rejected'>`.
    - La implementación de este plan, `PassThroughModerationService`, siempre devuelve `'approved'`. El plan 3 la reemplaza por el proveedor real.
  - Claves de almacenamiento: `photos/${userId}/${photoId}.webp`
  - Endpoints (todos con guard):
    - `POST /api/me/photos` (multipart, campo `file`):
      - el tipo se detecta por magic bytes y tiene que ser JPEG, PNG o WebP; si no, `415`;
      - si pesa más de 10 MB, `413`;
      - si el usuario ya tiene 6 fotos, `409 { error: 'max_photos' }`;
      - se guarda en la primera posición libre y responde `201 MeResponse`.
    - `POST /api/me/photos/import-x`:
      - descarga `xProfileImageUrl` reemplazando `_normal.` por `_400x400.` y la procesa igual que una subida;
      - si el usuario no tiene foto de X, `404 { error: 'no_x_photo' }`.
    - `DELETE /api/me/photos/:id`:
      - si es la única foto y el perfil estaba completo, `409 { error: 'last_photo' }`;
      - si no, borra la foto, compacta las posiciones (1..n) y responde `200 MeResponse`.
    - `PATCH /api/me/photos/order` con `{ ids: string[] }`:
      - la lista tiene que ser una permutación exacta de las fotos del usuario; si no, `400`;
      - responde `200 MeResponse`.
  - A partir de esta tarea, `MeResponse.photos` incluye solo las fotos `approved`, ordenadas por `position` y con URL firmada.

- [ ] **Step 1:** Escribir los tests que fallan. Usan `FakeStorage`, que guarda en un `Map` y devuelve `signedUrl` como `fake://key`:
  - `image-processor.test.ts`:
    - procesar `with-exif.jpg` → `sharp(out).metadata()` tiene `format: 'webp'`, `exif` undefined y un lado ≤ 1600.
  - `photos.e2e.test.ts`:
    - subir un JPEG → 201, `photos.length === 1`, posición 1;
    - subir un `.txt` renombrado a `.jpg` → 415;
    - subir la séptima foto → 409 `max_photos`;
    - borrar la única foto de un perfil completo → 409 `last_photo`;
    - borrar la foto 2 de 3 → las posiciones quedan 1 y 2;
    - reordenar con ids que no son del usuario → 400;
    - `import-x` con `xProfileImageUrl` en null → 404;
    - `import-x` con fetch falso → descarga `..._400x400.jpg` y deja 1 foto;
    - si el `MODERATION` falso devuelve `'rejected'`, la foto no aparece en `MeResponse.photos`.
- [ ] **Step 2:** Correr `pnpm --filter api test photos`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Multipart con `@nestjs/platform-express` + `multer` en memoria, con límite de 10 MB. Detección del tipo con `file-type`. Rate limit de uploads con `@nestjs/throttler`: 20 por hora por usuario (responde 429).
- [ ] **Step 4:** Correr `pnpm test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): photo upload, ordering, deletion and X import`.

---

### Task 8: Web — shell, landing y sesión

**Files:**
- Create:
  - `apps/web/src/api/client.ts`, `apps/web/src/api/me.ts`
  - `apps/web/src/routes/Landing.tsx`, `apps/web/src/routes/AppHome.tsx` (placeholder "acá va el mazo")
  - `apps/web/src/routes/RequireAuth.tsx`, `apps/web/src/router.tsx`
  - `apps/web/src/index.css` (tokens de Tailwind)
- Test:
  - `apps/web/src/routes/Landing.test.tsx`
  - `apps/web/src/routes/RequireAuth.test.tsx`

**Interfaces:**
- Consumes: `GET /api/me`, `POST /api/auth/logout`, `MeResponse`
- Produces:
  - `apiFetch<T>(path: string, init?: RequestInit): Promise<T>`: usa `credentials: 'include'` y tira `ApiError { status, body }` si la respuesta no es 2xx.
  - `useMe()`: query de TanStack con la clave `['me']`. Devuelve `null` si recibe un 401.
  - Rutas:
    - `/` → Landing
    - `/onboarding` → Onboarding (Task 9)
    - `/app` → AppHome
    - `/perfil` → ProfileEdit (Task 9)
  - `RequireAuth`:
    - sin sesión → redirige a `/`;
    - con el perfil incompleto y fuera de `/onboarding` → redirige a `/onboarding`.
  - Tokens de color en `@theme`: `--color-brand-blue: #29B6F6`, `--color-brand-pink: #FF3D8B`, tomados del logo.

- [ ] **Step 1:** Escribir los tests que fallan:
  - `Landing.test.tsx`:
    - renderiza el logo y un link "Entrar con X" con `href="/api/auth/x"`;
    - con `?login_error=1` muestra el texto *"X te dejó en visto. Probá de nuevo."*
  - `RequireAuth.test.tsx`, con `useMe` mockeado:
    - si devuelve `null`, redirige a `/`;
    - si `profileComplete` es false, redirige a `/onboarding`;
    - si `profileComplete` es true, renderiza el contenido.
- [ ] **Step 2:** Correr `pnpm --filter web test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. La landing es mobile-first: logo centrado, un claim satírico y el botón. El claim es elección libre del implementador, respetando las reglas de contenido del spec §8.1.
- [ ] **Step 4:** Correr `pnpm --filter web test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): app shell, landing and auth routing`.

---

### Task 9: Web — onboarding y edición de perfil

**Files:**
- Create:
  - `apps/web/src/routes/Onboarding.tsx`
  - `apps/web/src/routes/ProfileEdit.tsx`
  - `apps/web/src/profile/ProfileForm.tsx`, `apps/web/src/profile/PhotoManager.tsx`, `apps/web/src/profile/LocationPicker.tsx`
  - `apps/web/src/api/profile.ts`
- Test:
  - `apps/web/src/profile/ProfileForm.test.tsx`
  - `apps/web/src/profile/LocationPicker.test.tsx`
  - `apps/web/src/profile/PhotoManager.test.tsx`

**Interfaces:**
- Consumes: `PATCH /api/me`, los endpoints de fotos de la Task 7, `profileUpdateSchema`, `CITIES`, `GENDERS`
- Produces:
  - `ProfileForm`:
    - campos: fecha de nacimiento, género, a quién busca (selección múltiple), bio con contador de 500, distancia máxima y rango de edad;
    - valida en el cliente con el mismo `profileUpdateSchema` antes de enviar.
  - `PhotoManager`:
    - grilla de 6 lugares, subir, borrar, botón "Usar mi foto de X" y reordenar con flechas (sin drag & drop en la v1);
    - muestra los errores de la API: `max_photos`, `last_photo`, 415, 413.
  - `LocationPicker`:
    - botón "Usar mi ubicación", que llama a `navigator.geolocation.getCurrentPosition`;
    - si el usuario niega el permiso o no está disponible, muestra un select con `CITIES`.
  - Etiquetas de género: `man` → "Varón", `woman` → "Mujer", `nonbinary` → "No binarie".
  - `Onboarding`:
    - tres pasos: (1) datos, (2) fotos, (3) ubicación;
    - al terminar, refresca `['me']` y navega a `/app`.
  - `ProfileEdit`: reutiliza los tres componentes y suma el toggle "Hacer público mi elo" (`PATCH /api/me/elo-visibility`).

- [ ] **Step 1:** Escribir los tests que fallan:
  - `ProfileForm`:
    - una fecha de nacimiento de alguien de 17 años muestra el error *"Tenés que ser mayor de 18"* y no llama a la API;
    - con `ageMin` 30 y `ageMax` 25, muestra un error y no envía.
  - `LocationPicker`:
    - si `getCurrentPosition` llama al callback de error, aparece el select de ciudades, y al elegir `caba` se envía `onChange({ cityId: 'caba' })`.
  - `PhotoManager`:
    - una respuesta 409 `last_photo` muestra *"Sin fotos no hay match. Subí otra antes de borrar esta."*
- [ ] **Step 2:** Correr `pnpm --filter web test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar los componentes y las rutas.
- [ ] **Step 4:** Correr `pnpm test && pnpm typecheck`. Esperado: PASS.
- [ ] **Step 5:** Prueba manual en local:
  - levantar con `docker compose up -d db`, `pnpm --filter api db:migrate` y `pnpm dev`, con credenciales reales de la app de X en `.env`;
  - hacer el login y el onboarding completo desde un viewport de celular;
  - verificar que `/perfil` permite editar.
- [ ] **Step 6:** Commit con `feat(web): onboarding and profile editing`.
- [ ] **Step 7:** Agregar `apps/api/.env.example` y un README con la configuración local, incluida la creación de la app en el portal de X con el callback `http://localhost:5173/api/auth/x/callback`. Commit con `docs: local setup`.
