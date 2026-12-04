# Deploy en Railway

Twinder corre en [Railway](https://railway.com) con dos servicios (`api` y `web`), un Postgres con pgvector y un bucket S3. `apps/api/railway.json` y `apps/web/railway.json` documentan la configuración de build y healthcheck de cada servicio; lo que sigue es lo que se configura a mano una sola vez.

```
navegador ──► web (Caddy, dominio público)
                ├─ /api/*  y /s/*  ──► api (NestJS, red privada) ──► Postgres + bucket
                └─ resto           ──► SPA (archivos estáticos)
```

La web y la API comparten origen: la cookie de sesión es del dominio de `web` y la API no necesita dominio público.

## 1. Proyecto y entornos

1. Creá un proyecto nuevo en Railway y conectalo al repo de GitHub.
2. Railway crea el entorno `production`. Creá además `staging` (Settings → Environments → New Environment, duplicando `production`).
3. Todo lo que sigue se hace **en cada entorno**: cada uno tiene su base, su bucket, sus variables y su dominio.

## 2. Postgres con pgvector

La primera migración corre `CREATE EXTENSION IF NOT EXISTS vector`.

1. New → Database → **PostgreSQL** (el oficial de Railway). Dejale el nombre `Postgres`, que es el que usan las referencias de abajo.
2. La imagen oficial ya trae pgvector, pero hay que activarlo: en el servicio de Postgres → *Database* → *Extensions*, instalá `vector` (o corré `CREATE EXTENSION vector;` desde *Connect*). Hacelo antes del primer deploy de la API.

## 3. Bucket para las fotos

1. New → Bucket. Renombralo a `bucket`.
2. En la pestaña *Credentials* del bucket están el endpoint, la región, el nombre y las claves. Se usan en las variables `S3_*` de la API (paso 5).

Las fotos se sirven con URLs firmadas que vencen, así que el bucket queda privado.

## 4. Servicios `api` y `web`

Creá dos servicios desde el repo (New → GitHub Repo, dos veces), con la rama `main`, y llamalos `api` y `web`. En cada uno, en Settings:

| | `api` | `web` |
|---|---|---|
| Root Directory | *(vacío, la raíz del repo)* | *(vacío, la raíz del repo)* |
| Dockerfile Path | `apps/api/Dockerfile` | `apps/web/Dockerfile` |
| Healthcheck Path | `/api/health` (timeout 120 s) | `/` |
| Restart Policy | On Failure, 5 reintentos | On Failure, 5 reintentos |
| Watch paths | `apps/api/**`, `packages/**`, `pnpm-lock.yaml` | `apps/web/**`, `packages/**`, `pnpm-lock.yaml` |
| Private Networking | endpoint `api` | — |

El root queda en la raíz porque los Dockerfiles necesitan el monorepo entero (el paquete `shared` y el lockfile). Estos valores se cargan en Settings: los `railway.json` del repo tienen lo mismo, como referencia (los servicios nuevos de Railway no siempre aceptan apuntar a un archivo de configuración).

La API corre las migraciones al arrancar (`node dist/migrate.js && node dist/main.js`). Si una migración falla, el contenedor no arranca y el deploy anterior sigue sirviendo.

## 5. Variables

### `api`

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `3000` (fijalo a mano: la web lo referencia) |
| `DATABASE_URL` | `${{postgres.DATABASE_URL}}` |
| `SESSION_SECRET` | 48 bytes al azar: `openssl rand -base64 48`. Distinto en cada entorno. |
| `WEB_ORIGIN` | `https://<dominio de web>` (paso 6), sin barra final |
| `X_CLIENT_ID` | de la app de X (paso 7) |
| `X_CLIENT_SECRET` | de la app de X (paso 7) |
| `ADMIN_X_USER_IDS` | ids numéricos de X separados por coma (paso 9) |
| `S3_ENDPOINT` | `${{bucket.ENDPOINT}}` |
| `S3_REGION` | `${{bucket.REGION}}` |
| `S3_BUCKET` | `${{bucket.BUCKET}}` |
| `S3_ACCESS_KEY_ID` | `${{bucket.ACCESS_KEY_ID}}` |
| `S3_SECRET_ACCESS_KEY` | `${{bucket.SECRET_ACCESS_KEY}}` |
| `S3_FORCE_PATH_STYLE` | `false` (los buckets de Railway usan URLs virtual-host) |
| `AWS_REGION` | opcional (paso 8) |
| `AWS_ACCESS_KEY_ID` | opcional (paso 8) |
| `AWS_SECRET_ACCESS_KEY` | opcional (paso 8) |

Los nombres exactos de las variables del bucket aparecen en su pestaña *Variables*; si difieren, usá los que muestra Railway. La API valida todo al arrancar y, si falta algo, el log dice qué variable es.

### `web`

| Variable | Valor |
|---|---|
| `API_URL` | `http://${{api.RAILWAY_PRIVATE_DOMAIN}}:${{api.PORT}}` |

| `PORT` | `8080` (el puerto al que apunta el dominio público) |

## 6. Dominio

- En `web` → Settings → Networking → **Generate Domain** con puerto `8080` (o un dominio propio). Ese es el dominio de la app.
- `api` **no** lleva dominio público: la web le habla por la red privada.
- Copiá el dominio de `web` a `WEB_ORIGIN` de la API.

Sugerencia: `staging.<tu-dominio>` para staging y `<tu-dominio>` para producción.

## 7. App de X

En el [portal de desarrolladores de X](https://developer.x.com), en la app (OAuth 2.0, tipo **Web App**):

- Agregá un **Callback URL** por entorno: `https://<dominio de web>/api/auth/x/callback`.
- Website URL: el dominio de producción.
- Copiá Client ID y Client Secret a `X_CLIENT_ID` y `X_CLIENT_SECRET`.

Podés usar una sola app con los callbacks de los dos entornos, o una app por entorno para tener las credenciales separadas (más prolijo).

Twinder solo usa OAuth y `users/me` (scopes `users.read tweet.read`): no lee ni publica tweets.

## 8. AWS Rekognition (opcional)

Sin estas variables las fotos se aprueban sin revisar y la verificación con selfie responde 503 ("no disponible"). Para activarlas:

1. En AWS IAM, creá un usuario con una política que permita solo `rekognition:DetectModerationLabels` y `rekognition:CompareFaces`.
2. Creá una access key y cargá `AWS_REGION` (por ejemplo `us-east-1`), `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY` en la API.

Costo aproximado: alrededor de USD 1 cada 1.000 imágenes, tanto para la moderación (una llamada por foto subida) como para la verificación (una llamada por foto comparada en cada intento). Revisá la capa gratuita vigente en la página de precios de Rekognition.

## 9. Primer admin

1. Buscá tu id numérico de X (no el @usuario). Aparece en la tabla `users`, columna `x_user_id`, después de tu primer login, o en cualquier sitio de "X user id lookup".
2. Cargalo en `ADMIN_X_USER_IDS` y redeployá la API. Para varios admins, separalos con coma.
3. Entrá a `/admin` en la web: deberías ver la cola de reportes.

## 10. Después del primer deploy

En cada entorno, en este orden:

- [ ] `https://<dominio>/api/health` responde `{"status":"ok"}`.
- [ ] La home carga y los assets vienen con `Cache-Control: immutable`.
- [ ] Login con X: vuelve a la app con la sesión iniciada.
- [ ] Onboarding completo: datos, ciudad y una foto (que se vea, así se prueba el bucket).
- [ ] El mazo trae perfiles (en staging hacen falta al menos dos cuentas).
- [ ] Like cruzado → match → aparece en matches.
- [ ] Compartir un match: el link `/s/...` muestra la tarjeta y la imagen OG (`/s/.../og.png`) se ve al pegarlo en X.
- [ ] Reportar y bloquear; el reporte aparece en `/admin`.
- [ ] Si cargaste AWS: subir una foto pasa por la moderación y la verificación con selfie funciona.
- [ ] Logs de la API sin errores (Deployments → View logs).
