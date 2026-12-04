# Twinder — Plan 4: Online (compartir en X y deploy)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Las chicanas y el elo se comparten en X con una tarjeta Open Graph generada por el servidor, y el repo queda listo para desplegarse en Railway (staging y producción) con una guía paso a paso.

**Architecture:**

- **Snapshot inmutable.** Compartir crea una fila `shares` con el texto y el elo de ese momento. La URL pública `/s/:id` sirve una página HTML con las meta OG y Twitter, y redirige a la landing. `/s/:id/og.png` es una imagen 1200×630 que se arma con un SVG y se rasteriza con sharp (ya es dependencia). Ninguna de las dos expone la identidad de quien comparte.
- **Deploy.** Dos servicios:
  - `api`: Node, con las migraciones en el arranque;
  - `web`: Caddy, que sirve el build de Vite y hace reverse proxy de `/api/*` y `/s/*` hacia la API por la red privada de Railway.

  Todo queda en un mismo origen, así que no hay CORS y la cookie `SameSite=Lax` funciona.
- **El deploy real no se ejecuta en este plan:** necesita la cuenta de Railway y las credenciales de X del dueño. El plan deja todo listo y documentado.

**Tech Stack:** el de los planes anteriores, más Docker (multi-stage) y Caddy 2.

**Spec:** `docs/superpowers/specs/2026-12-02-twinder-design.md` (§6.6, §11)

## Global Constraints

- **Compartir no usa la API de X.** Se abre el web intent `https://x.com/intent/post?text=<texto>&url=<url>`.
- **La página y la imagen compartidas no muestran nombre, @, fotos ni ningún dato de la persona.** Solo la chicana o el número de elo, más la marca Twinder.
- Los ids de share son aleatorios: 10 caracteres base62, no adivinables.
- **Solo se comparten las chicanas con `shareable: true`.** Si no → 400 `not_shareable`.
- **Imagen OG:** 1200×630 PNG, con `Cache-Control: public, max-age=31536000, immutable`. Usa los colores de la marca: rosa `#ff3d8b` y celeste `#29b6f6`.
- **Producción:**
  - `trust proxy` activado, para que las cookies `secure` y el rate limit por IP funcionen detrás de Caddy y Railway;
  - `secure` en las cookies cuando `NODE_ENV=production` (ya existe);
  - las migraciones corren en el arranque de la API, antes de escuchar.
- **Healthcheck:** `GET /api/health`.
- Textos en español rioplatense.

## Review Focus

1. **Datos personales en la página o la imagen compartida:** el HTML de `/s/:id` no puede contener el `xUsername` ni el `xName` de quien comparte. → Task 2
2. **Un id de share inexistente** responde 404, no 500, tanto en la página como en la imagen. → Task 2
3. **Inyección en las meta tags:** el texto de la chicana va escapado en el HTML y en el SVG. → Task 2
4. **Popup bloqueado al compartir:** la ventana se abre de forma síncrona en el click y después se le asigna la URL. → Task 3
5. **El build de la imagen web no tiene la URL de la API fija:** la toma de una variable de entorno de Caddy. → Task 4

---

### Task 1: Shares (API y shared)

**Files:**
- Modify: `apps/api/src/db/schema.ts`
- Create: migración `0003_shares` (generada)
- Create: `packages/shared/src/share.ts` (+ export en `index.ts`)
- Create: `apps/api/src/share/share.service.ts`, `share.controller.ts`, `share.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `packages/shared/src/share.test.ts`, `apps/api/test/share/shares.e2e.test.ts`

**Interfaces:**
- En shared:
  - `createShareSchema = z.discriminatedUnion('kind', [{ kind: 'roast', roastId: z.enum(ROAST_IDS) }, { kind: 'elo' }])`. Hay que exportar `ROAST_IDS` desde `roasts.ts`.
  - `ShareResponse { id: string; url: string; intentUrl: string }`
  - `shareText(share: { kind: 'roast'; text: string } | { kind: 'elo'; elo: number }): string`:
    - para una chicana: `"Twinder me dijo: «<texto>»"`;
    - para el elo: `"Mi elo en Twinder es <elo>. ¿Y el tuyo?"`.
  - `xIntentUrl(text: string, url: string): string`
- Tabla `shares`: `id` (text PK), `userId` (FK con cascade), `kind` (text), `roastId` (text, nullable), `text` (text), `elo` (int, nullable), `createdAt`.
- `POST /api/shares` (con guard):
  - responde 201 `ShareResponse`;
  - `url = ${WEB_ORIGIN}/s/${id}`;
  - para una chicana, el texto es `pickRoast(roastId).text`;
  - para el elo, se guarda el elo del usuario en ese momento.

- [ ] **Step 1:** Tests:
  - `xIntentUrl('a b', 'https://t/s/1')` → `'https://x.com/intent/post?text=a%20b&url=https%3A%2F%2Ft%2Fs%2F1'`;
  - `shareText` con los dos tipos;
  - e2e:
    - compartir la chicana `bio_empty` → 201, `url` termina en `/s/<id>`, `id` cumple `/^[A-Za-z0-9]{10}$/`, e `intentUrl` contiene el texto codificado;
    - compartir `not_verified` (que no es compartible) → 400 `not_shareable`;
    - compartir el elo guarda el elo actual;
    - sin sesión → 401.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar. El id sale de `crypto.randomInt` sobre un alfabeto base62.
- [ ] **Step 4:** Correr `pnpm test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat: shareable roasts and elo snapshots`.

---

### Task 2: Página pública e imagen OG

**Files:**
- Create: `apps/api/src/share/og-image.ts`, `share-page.ts`, `public-share.controller.ts`
- Modify:
  - `apps/api/src/configure-app.ts`: excluye `s/*` del prefijo global
  - `apps/web/vite.config.ts`: proxy de `/s` en desarrollo
- Test: `apps/api/test/share/public-share.e2e.test.ts`, `apps/api/test/share/og-image.test.ts`

**Interfaces:**
- `renderShareSvg(share): string`: SVG de 1200×630 con:
  - fondo con degradé de rosa a celeste;
  - "Twinder" arriba;
  - el texto partido en líneas de hasta unos 28 caracteres (máximo 5 líneas, con "…");
  - el pie `twinder · el algoritmo que no te miente`.
  - Todo el texto va escapado para XML.
- `renderOgPng(share): Promise<Buffer>`: sharp, PNG de 1200×630.
- `sharePageHtml(share, origin): string`, con:
  - `og:title` "Twinder", `og:description` = el texto, `og:image` = `${origin}/s/${id}/og.png`, `og:url`;
  - `twitter:card` = `summary_large_image`;
  - un `<meta http-equiv="refresh" content="0; url=/">` y un link visible "Entrar a Twinder".
  - Todo escapado para HTML.
- `GET /s/:id` → 200 `text/html`; si no existe → 404 (también HTML).
- `GET /s/:id/og.png` → 200 `image/png` con el cache inmutable; si no existe → 404.

- [ ] **Step 1:** Tests:
  - la página de una chicana contiene `og:image` con `/s/<id>/og.png` y `summary_large_image`;
  - **no contiene el `xUsername` ni el `xName` de quien compartió**;
  - un texto con `<script>"&` aparece escapado en el HTML (`&lt;script&gt;&quot;&amp;`) y en el SVG;
  - la imagen responde 200 `image/png` con `Cache-Control` inmutable, y sharp la lee como 1200×630;
  - un id inexistente → 404 en la página y en la imagen;
  - `/api/health` sigue funcionando (el prefijo no se rompió).
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): public share page and open graph image`.

---

### Task 3: Web — "Compartir en X"

**Files:**
- Create:
  - `apps/web/src/api/share.ts`
  - `apps/web/src/share/ShareButton.tsx`
- Modify:
  - `apps/web/src/game/RoastToast.tsx`
  - `apps/web/src/routes/Elo.tsx`: botón para compartir el elo, y uno en cada chicana compartible
- Test: `apps/web/src/share/ShareButton.test.tsx`, más un caso en `RoastToast.test.tsx`

**Interfaces:**
- `createShare(input: CreateShare): Promise<ShareResponse>`.
- `ShareButton({ input, label = 'Compartir en X' })`, al hacer click:
  1. abre `window.open('', '_blank')` de forma síncrona;
  2. espera `createShare`;
  3. le asigna `intentUrl` a `w.location.href`.
  - Si falla, cierra la ventana y muestra "No pudimos armar el link. Probá de nuevo."
- `RoastToast` muestra el botón solo si `roast.shareable`.

- [ ] **Step 1:** Tests:
  - con `window.open` mockeado para que devuelva `{ location: { href: '' }, close: vi.fn() }`, el click llama a `createShare({ kind: 'roast', roastId: 'bio_empty' })` y la ventana termina con el `intentUrl`;
  - si falla, se cierra la ventana y aparece el error;
  - `RoastToast` con una chicana no compartible no muestra el botón.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter web test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): share roasts and elo on X`.

---

### Task 4: Listo para producción: imágenes Docker y proxy

**Files:**
- Create:
  - `apps/api/src/migrate.ts`: aplica las migraciones con `drizzle-orm/node-postgres/migrator`
  - `apps/api/Dockerfile`
  - `apps/web/Dockerfile`
  - `apps/web/Caddyfile`
  - `.dockerignore`
- Modify:
  - `apps/api/src/configure-app.ts`: `trust proxy`
  - `apps/api/package.json`: `start:prod` = `node dist/migrate.js && node dist/main.js`
  - `.github/workflows/ci.yml`: un job que construye las dos imágenes
- Test: `apps/api/test/configure-app.test.ts`

**Interfaces:**
- **Dockerfile de la API**, multi-stage con node:24-slim y pnpm por corepack:
  - instala con `--frozen-lockfile`;
  - hace el build de shared y de la API;
  - usa `pnpm deploy --prod --legacy` para la imagen final;
  - instala `fonts-dejavu-core`, para que el SVG de la imagen OG tenga fuentes;
  - copia la carpeta `drizzle` de las migraciones;
  - `CMD ["sh","-c","node dist/migrate.js && node dist/main.js"]`.
- **Dockerfile de la web:**
  - una etapa de build con node que corre `pnpm --filter web build`;
  - la etapa final con `caddy:2-alpine` copia `dist` y el `Caddyfile`.
- **Caddyfile:**
  - escucha en `:{$PORT:8080}`;
  - hace `reverse_proxy {$API_URL}` para `/api/*` y `/s/*`;
  - el resto es SPA: `try_files {path} /index.html`;
  - con `encode gzip` y los headers de seguridad básicos.
- `configureApp` hace `app.getHttpAdapter().getInstance().set('trust proxy', 1)`.

- [ ] **Step 1:** Test: `configureApp` deja `trust proxy` en 1. Se comprueba con una app de test y `app.getHttpAdapter().getInstance().get('trust proxy')`.
- [ ] **Step 2:** Correr el test. Esperado: FAIL.
- [ ] **Step 3:** Implementar todo lo de la tarea.
- [ ] **Step 4:** Verificar:
  - `docker build -f apps/api/Dockerfile .` y `docker build -f apps/web/Dockerfile .` terminan bien;
  - levantar las dos imágenes contra el Postgres local, con `API_URL` apuntando a la API, y comprobar que `GET :8080/api/health` = ok, que `GET :8080/` devuelve el `index.html` y que `GET :8080/perfil` también lo devuelve (fallback de SPA);
  - las migraciones corren en el arranque.
- [ ] **Step 5:** Commit con `feat: production images, migrations on boot and same-origin proxy`.

---

### Task 5: Railway: configuración y guía de deploy

**Files:**
- Create:
  - `apps/api/railway.json` y `apps/web/railway.json` (config as code)
  - `docs/deploy.md`
- Modify: `README.md` (link a la guía)

**Interfaces:**
- **`railway.json` de la API:**
  - builder `DOCKERFILE` con `dockerfilePath` `apps/api/Dockerfile`;
  - `healthcheckPath` `/api/health`;
  - `restartPolicyType` `ON_FAILURE`.
- **`railway.json` de la web:** el Dockerfile de la web, con healthcheck en `/`.
- **`docs/deploy.md`.** Paso a paso para staging y producción:
  1. el proyecto de Railway con dos entornos;
  2. Postgres con pgvector (el template de pgvector de Railway, o `CREATE EXTENSION vector` con permisos);
  3. el bucket de Railway: variables `S3_*`;
  4. los servicios `api` y `web` con su root y su config;
  5. la tabla de variables de cada servicio. `API_URL` = `http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}}`;
  6. el dominio público, solo en `web`;
  7. la app de X: callback `https://<dominio>/api/auth/x/callback` por entorno;
  8. las variables de AWS Rekognition (opcionales) y el costo aproximado;
  9. el primer admin con `ADMIN_X_USER_IDS`;
  10. qué probar después del primer deploy.

- [ ] **Step 1:** Validar los JSON con `node -e "JSON.parse(...)"` y revisar que los nombres de variables de la guía coincidan con `env.ts` (con un script que extrae las claves del schema y las busca en la guía).
- [ ] **Step 2:** Commit con `docs: railway config and deploy guide`.
