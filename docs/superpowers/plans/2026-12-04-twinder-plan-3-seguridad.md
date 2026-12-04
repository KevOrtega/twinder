# Twinder — Plan 3: Seguridad (bloqueos, reportes, moderación y verificación con selfie)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El usuario puede bloquear y reportar. El admin modera desde un panel. Las fotos pasan por moderación automática real. El usuario puede verificarse con una selfie que se borra apenas se usa. Además hay política de privacidad y términos.

**Architecture:**

- Los bloqueos se aplican en el mismo lugar que el resto de las reglas del juego: `CandidatesRepo`, que comparten el mazo y el swipe. Además, la lista de matches los filtra.
- Los servicios externos (moderación de imágenes y comparación facial) se inyectan por token:
  - **Con credenciales de AWS:** se usa AWS Rekognition.
  - **Sin credenciales:**
    - la moderación queda en modo pass-through (como hoy);
    - la verificación responde `503 verification_unavailable`.
  - Los tests usan fakes.
- La selfie **nunca** se escribe en disco ni en el storage. Vive en memoria durante el request.

**Tech Stack:** el de los planes 1 y 2, más `@aws-sdk/client-rekognition`.

**Spec:** `docs/superpowers/specs/2026-12-02-twinder-design.md` (§3, §6.5, §6.7, §9, §10, §14)

## Global Constraints

- **Bloquear:** la otra persona desaparece para siempre **en las dos direcciones**:
  - mazo, swipes y matches;
  - un match existente se marca como deshecho.
- **Reportar:** motivo (enum) y comentario opcional de hasta 500 caracteres. **Además bloquea automáticamente.**
- **Motivos de reporte:** `fake_profile`, `harassment`, `inappropriate_photos`, `underage`, `spam` y `other`, con etiquetas en español en shared.
- **Panel de admin:** solo `role = 'admin'`; el resto recibe `403 { error: 'forbidden' }`.
  - Muestra los reportes abiertos con el perfil reportado, incluidas sus fotos.
  - Acciones: `dismiss` (desestimar), `hide_photo` (pasa la foto a `rejected`) y `suspend` (suspende al usuario y le cierra las sesiones).
- **Moderación con Rekognition:** `DetectModerationLabels` con confianza mínima de 80. Se rechaza si aparece alguna etiqueta de primer nivel en `Explicit Nudity`, `Explicit`, `Violence`, `Visually Disturbing` o `Hate Symbols`. **Nunca se puntúa el atractivo.**
- **Selfie:**
  - consentimiento explícito (`consent=true` en el form);
  - JPEG, PNG o WebP de hasta 10 MB;
  - se compara contra las fotos aprobadas con `CompareFaces` y similitud mínima de **90**;
  - máximo **5 intentos cada 24 h**;
  - cada intento queda en `verification_attempts` (`result`: `match`, `no_match`, `no_face`), **sin la imagen**.
- **La tilde se pierde** (`verifiedAt = null`) cuando se sube o se borra una foto.
- **Política de privacidad y términos** en `/privacidad` y `/terminos`. Con aviso visible: *"Borrador: pendiente de revisión legal"*.
- Textos en español rioplatense. Las chicanas no apuntan a rasgos.

## Review Focus

1. **Bloqueo en las dos direcciones.** Si A bloquea a B, B tampoco ve a A en su mazo, no puede swipearlo y el match desaparece para los dos. → Task 2
2. **Un no-admin llamando a `/api/admin/*`** recibe 403, nunca datos. → Task 3
3. **Que la selfie llegue a cualquier storage o log.** El `FakeStorage` tiene que seguir vacío después de verificar. → Task 5
4. **Verificar sin fotos aprobadas, o pasar el límite de intentos,** responde un 4xx claro sin llamar al servicio pago. → Task 5
5. **Un usuario suspendido** no puede seguir usando una sesión que ya tenía. → Task 3

---

### Task 1: Tablas de seguridad

**Files:**
- Modify: `apps/api/src/db/schema.ts`
- Create: `apps/api/drizzle/0002_safety.sql` (generada)
- Create: `packages/shared/src/safety.ts` (+ export en `index.ts`)
- Test: `apps/api/test/db-safety.test.ts`, `packages/shared/src/safety.test.ts`

**Interfaces:**
- Produces, en shared:
  - `REPORT_REASONS = ['fake_profile','harassment','inappropriate_photos','underage','spam','other'] as const`, `ReportReason`
  - `REPORT_REASON_LABELS: Record<ReportReason, string>` con estas etiquetas: "Perfil falso", "Acoso o mensajes ofensivos", "Fotos inapropiadas", "Parece menor de edad", "Spam o estafa", "Otro"
  - `reportSchema = z.strictObject({ targetId: z.uuid(), reason: z.enum(REPORT_REASONS), comment: z.string().trim().max(500).optional() })`
  - `blockSchema = z.strictObject({ targetId: z.uuid() })`
- Produces, en schema:
  - **`blocks`:** `blockerId`, `blockedId` (FK con cascade), `createdAt`, con PK compuesta (`blockerId`, `blockedId`).
  - **`reportStatusEnum`:** `open | dismissed | actioned`.
  - **`reports`:** `id`, `reporterId`, `reportedId` (FK con cascade), `reason` (text), `comment` (nullable), `status` (default `open`), `resolvedBy` (FK nullable, set null), `resolvedAt`, `createdAt`.
  - **`verificationResultEnum`:** `match | no_match | no_face`.
  - **`verificationAttempts`:** `id`, `userId` (FK con cascade), `result`, `createdAt`. **Sin columna de imagen.**
  - Tipos: `Report`, `Block`.

- [ ] **Step 1:** Tests:
  - un bloqueo repetido viola la PK;
  - `verification_attempts` no tiene columnas de tipo `bytea` ni con nombre parecido a `image` o `selfie`;
  - `reportSchema` rechaza un comentario de 501 caracteres y un motivo desconocido.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar y correr `db:generate --name safety`.
- [ ] **Step 4:** Correr `pnpm test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat: safety tables and report schemas`.

---

### Task 2: Bloquear y reportar (API)

**Files:**
- Create: `apps/api/src/safety/safety.service.ts`, `safety.controller.ts`, `safety.module.ts`
- Modify:
  - `apps/api/src/game/candidates.repo.ts`: excluye los bloqueos en las dos direcciones
  - `apps/api/src/game/matches.service.ts`: oculta los matches con bloqueo
  - `apps/api/src/app.module.ts`
- Test: `apps/api/test/safety/blocks-reports.e2e.test.ts`

**Interfaces:**
- **`POST /api/blocks { targetId }`:**
  - 204 si sale bien;
  - es idempotente (`onConflictDoNothing`);
  - setea `unmatchedAt` en el match del par, si existe;
  - si `targetId` soy yo o no existe → 404 `not_found`.
- **`POST /api/reports { targetId, reason, comment? }`:**
  - 201 `{ id }`;
  - crea el reporte y el bloqueo en una transacción;
  - mismas reglas de 404.
- `SafetyService.block(tx | db, blockerId, blockedId)` es reutilizable.

- [ ] **Step 1:** Tests:
  - después de que A bloquea a B, B no está en el mazo de A **y A no está en el mazo de B**;
  - B no puede swipear a A (404);
  - con un match previo, después del bloqueo `GET /api/matches` está vacío para los dos;
  - un reporte con comentario → 201, queda 1 fila en `reports` y 1 en `blocks`;
  - un motivo inválido → 400;
  - un reporte a mí mismo → 404;
  - bloquear dos veces → 204 las dos veces.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar. En `CandidatesRepo.find` hay que agregar `not exists (select 1 from blocks where (blocker=me and blocked=u) or (blocker=u and blocked=me))`.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): blocks and reports`.

---

### Task 3: Panel de admin (API)

**Files:**
- Create: `apps/api/src/admin/admin.guard.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `packages/shared/src/admin.ts` (DTOs)
- Test: `apps/api/test/admin/admin.e2e.test.ts`

**Interfaces:**
- En shared:
  - `AdminReportDto { id; reason: ReportReason; comment: string | null; createdAt: string; reporter: { id; xUsername }; reported: { id; xUsername; xName; bio: string | null; status: 'active' | 'suspended'; openReports: number; photos: { id; url; moderationStatus }[] } }`
  - `resolveReportSchema = z.discriminatedUnion('action', [{ action: 'dismiss' }, { action: 'hide_photo', photoId: uuid }, { action: 'suspend' }])`
- `AdminGuard`: corre después de `SessionGuard` y exige `role === 'admin'`; si no → 403 `{ error: 'forbidden' }`.
- `GET /api/admin/reports` → `AdminReportDto[]`: los abiertos, del más viejo al más nuevo.
- `POST /api/admin/reports/:id/resolve` → 204.
  - `dismiss` → el estado pasa a `dismissed`.
  - `hide_photo` → la foto (que tiene que ser del reportado; si no → 404) pasa a `rejected`, y el reporte a `actioned`.
  - `suspend` → el usuario pasa a `suspended`, se borran sus sesiones, y el reporte pasa a `actioned`.
  - En todos los casos se setean `resolvedBy` y `resolvedAt`. Si el reporte no existe o ya está resuelto → 404.
- `POST /api/admin/users/:id/suspend` → 204. Suspende y cierra las sesiones.

- [ ] **Step 1:** Tests:
  - un usuario común en `GET /api/admin/reports` → 403;
  - el admin (login con `ADMIN_X_USER_IDS=x-admin`) ve el reporte con las fotos del reportado;
  - `hide_photo` deja la foto en `rejected` y la saca del mazo de otros;
  - `suspend` → la sesión que ya tenía el suspendido recibe 401 en `/api/me`;
  - resolver dos veces → la segunda vez 404;
  - `dismiss` → el reporte deja de aparecer en la lista.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): admin moderation panel`.

---

### Task 4: Moderación real con Rekognition y la tilde que se pierde

**Files:**
- Create: `apps/api/src/aws/rekognition.ts`: crea el cliente si hay credenciales
- Modify:
  - `apps/api/src/photos/moderation.service.ts`: agrega `RekognitionModerationService`
  - `apps/api/src/photos/storage.module.ts`: elige el proveedor según el env
  - `apps/api/src/config/env.ts`: agrega `AWS_REGION`, `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY`, todas opcionales
  - `apps/api/src/photos/photos.service.ts`: `upload`, `importFromX` y `remove` setean `verifiedAt = null`
  - `apps/api/.env.example`
- Test: `apps/api/test/photos/rekognition-moderation.test.ts`, más casos en `photos.e2e.test.ts`

**Interfaces:**
- `REKOGNITION` token: `{ send(cmd): Promise<unknown> } | null`.
- `RekognitionModerationService.review(image: Buffer): Promise<'approved' | 'rejected'>`:
  - llama a `DetectModerationLabels` con `MinConfidence: 80`;
  - rechaza si algún label tiene `ParentName` o `Name` en `BLOCKED_CATEGORIES`.
- Si no hay credenciales → `PassThroughModerationService`, como hoy.

- [ ] **Step 1:** Tests:
  - con un cliente fake que devuelve `[{ Name: 'Explicit Nudity', ParentName: '' }]` → `rejected`;
  - con `[{ Name: 'Smoking', ParentName: 'Drugs & Tobacco' }]` → `approved`;
  - el comando lleva `MinConfidence: 80` y la imagen en `Image.Bytes`;
  - e2e: un usuario verificado sube una foto → `GET /api/me` devuelve `verified: false`; lo mismo al borrar una.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): rekognition photo moderation; photo changes drop verification`.

---

### Task 5: Verificación con selfie (API)

**Files:**
- Create:
  - `apps/api/src/verification/face-comparer.ts`: token `FACE_COMPARER`, `RekognitionFaceComparer`
  - `apps/api/src/verification/verification.service.ts`, `verification.controller.ts`, `verification.module.ts`
- Modify:
  - `apps/api/src/app.module.ts`
  - `apps/api/test/support/test-app.ts`: un comparador fake configurable
- Test: `apps/api/test/verification/verification.e2e.test.ts`

**Interfaces:**
- `FaceComparer.compare(selfie: Buffer, photo: Buffer): Promise<'match' | 'no_match' | 'no_face'>`.
  - Rekognition usa `CompareFaces` con `SimilarityThreshold: 90`.
  - Si no hay cara en la selfie (`InvalidParameterException`) → `no_face`.
- `StorageService` suma `get(key): Promise<Buffer>` para leer las fotos y compararlas. El S3 usa `GetObject`; el fake lee de `objects`.
- `POST /api/me/verification` (multipart: `selfie` y `consent`). Responde `200 { verified: boolean; result: 'match' | 'no_match' | 'no_face'; attemptsLeft: number }`.
  - Sin `consent=true` → 400 `consent_required`.
  - Sin fotos aprobadas → 409 `no_photos`.
  - Con 5 o más intentos en 24 h → 429 `too_many_attempts`.
  - Sin comparador configurado → 503 `verification_unavailable`.
  - Un tipo de archivo inválido → 415.
  - Compara contra las fotos aprobadas en orden, y alcanza con un `match`.
  - Registra el intento.
  - Si hay match → setea `verifiedAt = now`.

- [ ] **Step 1:** Tests, con comparador fake:
  - un match → `verified: true` y `GET /api/me` devuelve `verified: true`;
  - un no_match → `verified: false` y `attemptsLeft: 4`;
  - al sexto intento → 429, y el comparador **no** se llama;
  - sin consentimiento → 400, sin llamar al comparador;
  - sin fotos → 409;
  - **después de cualquier resultado, `ta.storage.objects` contiene solo las fotos de perfil** (la selfie no se guardó);
  - sin comparador → 503.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar. El buffer de la selfie solo vive dentro del handler.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): selfie verification`.

---

### Task 6: Web — bloquear y reportar

**Files:**
- Create:
  - `apps/web/src/api/safety.ts`
  - `apps/web/src/safety/ReportDialog.tsx`
  - `apps/web/src/safety/SafetyMenu.tsx`
- Modify:
  - `apps/web/src/game/Deck.tsx`: botón "Más opciones" en la carta
  - `apps/web/src/routes/Matches.tsx`: menú en cada match
- Test: `apps/web/src/safety/ReportDialog.test.tsx`, más casos en `Deck.test.tsx` y `Matches.test.tsx`

**Interfaces:**
- `block(targetId)` y `report(targetId, reason, comment?)`.
- **`SafetyMenu`** (`aria-label` "Más opciones"): ofrece "Bloquear" (con `window.confirm`) y "Reportar".
  - Al terminar llama a `onDone()`: el mazo saca la carta y la lista de matches se refresca.
- **`ReportDialog`:**
  - radios con `REPORT_REASON_LABELS`, textarea "Comentario (opcional)" y botón "Enviar reporte";
  - al enviar muestra *"Gracias. Lo revisamos y ya no se van a ver."*

- [ ] **Step 1:** Tests:
  - reportar con el motivo "Perfil falso" → `report('c1', 'fake_profile', undefined)`;
  - en el mazo, bloquear saca la carta y muestra la siguiente;
  - en matches, bloquear → llama a `block` con el id del **usuario**. Por eso `MatchDto` suma `userId`, un cambio chico en shared y en la API con su test.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): block and report`.

---

### Task 7: Web — verificación con selfie

**Files:**
- Create:
  - `apps/web/src/routes/Verification.tsx`
  - `apps/web/src/verification/SelfieCapture.tsx`
- Modify:
  - `apps/web/src/api/profile.ts`: `verify(selfie: Blob)`
  - `apps/web/src/router.tsx`: ruta `/verificacion`
  - `apps/web/src/routes/ProfileEdit.tsx`: link "Verificarme"
- Test: `apps/web/src/routes/Verification.test.tsx`

**Interfaces:**
- **Consentimiento:** un checkbox *"Acepto que Twinder compare esta selfie con mis fotos. La selfie se borra apenas termina la comparación."*, con link a `/privacidad`. Sin el tilde, el botón queda deshabilitado.
- **`SelfieCapture`:**
  - usa `getUserMedia({ video: { facingMode: 'user' } })` y saca la foto con un canvas como JPEG;
  - si la cámara no está disponible o el usuario no da permiso, ofrece un input `type=file accept="image/*" capture="user"` con el label "Subir selfie".
- **Mensajes de resultado:**
  - `match`: "Listo, tenés la tilde. Catfish descartado."
  - `no_match`: "No te pareciste a tus fotos. Te quedan N intentos."
  - `no_face`: "No encontramos una cara. Más luz, menos filtro."
  - 429: "Llegaste al límite de intentos. Probá mañana."
  - 503: "La verificación no está disponible todavía."

- [ ] **Step 1:** Tests, con `verify` mockeado y usando el fallback de archivo (en jsdom no hay cámara):
  - el botón "Verificarme" está deshabilitado hasta tildar el consentimiento;
  - un match muestra el mensaje de éxito;
  - un no_match muestra los intentos restantes;
  - un 429 muestra el límite.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter web test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): selfie verification`.

---

### Task 8: Web — panel de admin

**Files:**
- Create:
  - `apps/web/src/api/admin.ts`
  - `apps/web/src/routes/Admin.tsx`
- Modify:
  - `apps/web/src/router.tsx`: ruta `/admin`
  - `apps/web/src/layout/AppLayout.tsx`: link "Admin" solo si `me.role === 'admin'`
- Test: `apps/web/src/routes/Admin.test.tsx`

**Interfaces:**
- La ruta `/admin` redirige a `/app` si el usuario no es admin.
- Muestra una lista de reportes, cada uno con:
  - el motivo (etiqueta), el comentario y el @ de quien reportó y de quien fue reportado;
  - las fotos, cada una con su botón "Ocultar foto N";
  - los botones "Desestimar" y "Suspender" (este último con confirmación).
- Sin reportes muestra "Nada que moderar. Raro."

- [ ] **Step 1:** Tests:
  - un no-admin es redirigido;
  - el admin ve el reporte;
  - "Desestimar" → `resolveReport(id, { action: 'dismiss' })`;
  - "Ocultar foto 1" → `{ action: 'hide_photo', photoId }`;
  - "Suspender" con confirmación → `{ action: 'suspend' }`.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter web test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): admin moderation panel`.

---

### Task 9: Política de privacidad y términos

**Files:**
- Create:
  - `apps/web/src/routes/Privacy.tsx`, `Terms.tsx`
  - `apps/web/src/layout/LegalFooter.tsx`
- Modify:
  - `apps/web/src/router.tsx`: `/privacidad` y `/terminos`, públicas
  - `apps/web/src/routes/Landing.tsx`: footer y el texto "Al entrar aceptás los términos y la política de privacidad"
- Test: `apps/web/src/routes/Legal.test.tsx`

**Interfaces:**
- **Política de privacidad.** Cubre, en lenguaje claro:
  - qué datos se toman de X (id, @, nombre, foto, bio);
  - qué carga el usuario;
  - la ubicación aproximada (~1 km);
  - la selfie: dato biométrico sensible, con consentimiento, **borrada al terminar la comparación** y procesada por AWS Rekognition;
  - la moderación de fotos;
  - que el historial de elo es anónimo;
  - los derechos ARCO de la Ley 25.326 y cómo ejercerlos (borrar la cuenta pidiéndolo por DM a la cuenta de X de Twinder, hasta que exista el botón);
  - la mayoría de edad;
  - que no se venden datos.
- **Términos:**
  - +18;
  - una persona, una cuenta;
  - qué conductas están prohibidas;
  - que la sátira apunta a comportamientos;
  - la moderación y la suspensión;
  - que el servicio es gratis y "tal cual".
- Las dos páginas muestran el aviso "Borrador: pendiente de revisión legal".

- [ ] **Step 1:** Tests:
  - `/privacidad` menciona "dato biométrico" y "25.326";
  - la landing tiene links a las dos páginas;
  - las dos páginas muestran el aviso de borrador.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm test && pnpm typecheck && pnpm lint`. Esperado: PASS.
- [ ] **Step 5:** Prueba en navegador: reportar desde el mazo, resolver como admin y ver las páginas legales.
- [ ] **Step 6:** Commit con `feat(web): privacy policy and terms`.
