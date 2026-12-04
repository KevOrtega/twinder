# Twinder — Plan 2: El juego (mazo, swipes, match, elo y chicanas)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Con un perfil completo, el usuario swipea un mazo ordenado de forma explicable, hace match (que revela el @ de X), ve su elo con el historial y el motivo de cada cambio, y recibe chicanas por su comportamiento.

**Architecture:**

- **Filtrado en SQL, orden en TypeScript.** El mazo filtra los candidatos en SQL (filtros duros) y los ordena con una función pura (`rankDeck`), fácil de testear y de explicar al usuario.
- **Lógica pura en `packages/shared`.** La matemática del elo, la selectividad y el catálogo de chicanas viven ahí: la API y la web los usan igual (por ejemplo, la sección "Cómo funciona" lee las mismas constantes).
- **El elo solo cambia para quien recibe el swipe.** Cada cambio queda como un evento que guarda el elo de la contraparte, nunca su identidad.

**Tech Stack:** el del plan 1. Sin dependencias nuevas, salvo que alguna tarea lo indique.

**Spec:** `docs/superpowers/specs/2026-12-02-twinder-design.md` (§6.2–6.4, §7, §8)

## Global Constraints

- **Constantes del elo:** inicial 1000 (ya existe), **K = 32**, escala 400.
  - Like recibido: `delta = round(K × (1 − E))`.
  - Pass recibido: `delta = round(−K × E)`.
  - `E = 1 / (1 + 10^((R_swiper − R_target)/400))`.
  - El elo nunca baja de 0.
- **Selectividad:** ventana de los **últimos 50 swipes**, umbral de **más del 80% de likes**, y solo se aplica con al menos **20 swipes**. No resta elo: multiplica por **0.5** el puntaje del penalizado en los mazos ajenos. Es reversible: se recalcula en cada lectura.
- **Intercalado de interés mutuo:** **1 de cada 4** cartas (posiciones 4, 8, 12…) viene de quienes ya te dieron like, si hay.
- **Impulso de cuenta nueva:** cuentas con menos de **3 días** desde `createdAt`.
- **Elegibilidad para aparecer en un mazo:** `status = 'active'`, perfil completo (`birthdate`, `gender`, `interestedIn` no vacío, `lat`/`lng` y al menos 1 foto `approved`).
- **Filtros del mazo** (en las dos direcciones):
  - mi género ∈ su `interestedIn` y su género ∈ mi `interestedIn`;
  - su edad ∈ [mi `ageMin`, mi `ageMax`] y mi edad ∈ [su `ageMin`, su `ageMax`];
  - distancia ≤ mi `maxDistanceKm` **y** ≤ su `maxDistanceKm`.
  - Además se excluyen: yo mismo, los que ya swipeé y los matches deshechos.
- **El @ de X no aparece en ninguna carta ni en el historial de elo.** Solo se muestra en los matches.
- **El historial de elo nunca guarda ni devuelve la identidad de la contraparte**, solo su elo en ese momento.
- **Las chicanas apuntan a comportamientos, nunca a rasgos** (spec §8.1), y siempre dicen qué hacer para mejorar cuando el comportamiento perjudica al usuario.
- **Rate limit de swipes:** 600 por hora por usuario.
- Textos en español rioplatense.

## Review Focus

1. **Swipe doble, o a alguien que no está en tu mazo** (vos mismo, un suspendido o alguien inexistente). Tiene que responder un 4xx claro, nunca un 500, y no alterar el elo. → Task 5
2. **Likes cruzados casi simultáneos.** Tiene que quedar exactamente **un** match, no dos. → Task 5
3. **Perfil incompleto pidiendo el mazo.** Responde 409 `profile_incomplete`, no un mazo vacío sin explicación. → Task 4
4. **Un match deshecho** no vuelve a aparecer en el mazo ni en la lista de matches de ninguno de los dos. → Task 6
5. **Elo cerca de 0 que recibe un pass:** nunca queda negativo. → Task 2

---

### Task 1: Tablas del juego

**Files:**
- Modify: `apps/api/src/db/schema.ts`
- Create: `apps/api/drizzle/0001_game.sql` (generada)
- Test: `apps/api/test/db-game.test.ts`

**Interfaces:**
- Produces, en `schema.ts`:
  - **`swipeDirectionEnum`:** `like | pass`.
  - **`swipes`:** `id` (uuid), `swiperId` (fk users, cascade), `swipedId` (fk users, cascade), `direction`, `createdAt`.
    - Único (`swiperId`, `swipedId`).
    - Índice en (`swipedId`, `direction`).
  - **`matches`:** `id` (uuid), `userAId` (fk), `userBId` (fk), `createdAt`, `unmatchedAt` (nullable).
    - Siempre `userAId < userBId` (comparación de uuid como texto).
    - Único (`userAId`, `userBId`).
  - **`eloReasonEnum`:** `like_received | pass_received`.
  - **`eloEvents`:** `id`, `userId` (fk, cascade), `delta` (int), `eloAfter` (int), `reason`, `counterpartElo` (int), `createdAt`. Índice (`userId`, `createdAt`). **Sin columna de contraparte.**
  - **`roastEvents`:** `id`, `userId` (fk, cascade), `roastId` (text), `shownAt` (default now), `shared` (bool, default false). Índice (`userId`, `roastId`, `shownAt`).
  - Tipos exportados: `Swipe`, `Match`, `EloEvent`.

- [ ] **Step 1:** Test `db-game.test.ts`:
  - un segundo swipe con el mismo (`swiperId`, `swipedId`) tira una violación de unicidad;
  - un segundo match con el mismo par (`userAId`, `userBId`) tira una violación de unicidad;
  - `eloEvents` no tiene ninguna columna que referencie a otro usuario: las únicas FK de la tabla apuntan a `userId` (consultar `information_schema.table_constraints`).
- [ ] **Step 2:** Correr `pnpm --filter api test db-game`. Esperado: FAIL.
- [ ] **Step 3:** Agregar las tablas y correr `pnpm --filter api db:generate --name game`.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): game tables (swipes, matches, elo events, roast events)`.

---

### Task 2: Elo y selectividad (shared)

**Files:**
- Create:
  - `packages/shared/src/elo.ts`
  - `packages/shared/src/elo.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Produces:
  - `ELO = { initial: 1000, k: 32, scale: 400 } as const`
  - `SELECTIVITY = { window: 50, minSwipes: 20, maxLikeRate: 0.8, visibilityFactor: 0.5 } as const`
  - `expectedScore(target: number, swiper: number): number`
  - `eloDelta(target: number, swiper: number, direction: 'like' | 'pass'): number`: entero; recorta para que `target + delta ≥ 0`.
  - `likeRate(recentDirections: ('like' | 'pass')[]): number`: 0 si la lista está vacía.
  - `isSelectivityPenalized(recentDirections: ('like' | 'pass')[]): boolean`: true si `length ≥ 20` y `likeRate > 0.8`. La lista ya viene recortada a los últimos 50.

- [ ] **Step 1:** Tests:
  - `eloDelta(1000, 1000, 'like') === 16` y `eloDelta(1000, 1000, 'pass') === -16`;
  - `eloDelta(1000, 1400, 'like') > eloDelta(1000, 1000, 'like')`: el like de alguien con más elo vale más;
  - `Math.abs(eloDelta(1000, 1400, 'pass')) < 16`: el pass de alguien con mucho más elo pesa menos;
  - `eloDelta(5, 1000, 'pass') === -5`: nunca queda negativo;
  - `isSelectivityPenalized` con 19 likes → false (menos de 20 swipes);
  - 50 swipes con 41 likes → true (82%);
  - 50 swipes con 40 likes → false (80% no supera el umbral);
  - `likeRate([]) === 0`.
- [ ] **Step 2:** Correr `pnpm --filter @twinder/shared test elo`. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr el mismo comando. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(shared): elo math and selectivity`.

---

### Task 3: Catálogo de chicanas y DTOs del juego (shared)

**Files:**
- Create:
  - `packages/shared/src/roasts.ts`
  - `packages/shared/src/roasts.test.ts`
  - `packages/shared/src/game.ts` (DTOs)
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Produces:
  - `type RoastId = 'like_rate_high' | 'bio_empty' | 'single_photo' | 'not_verified' | 'pass_streak' | 'elo_public' | 'match_streak' | 'deck_empty'`
  - `interface RoastDef`:
    - `id: RoastId`
    - `kind: 'toast' | 'profile'`: las toast salen como notificación y tienen cooldown; las profile se muestran mientras se cumpla la condición
    - `texts: string[]`: una o más variantes
    - `tip: string | null`: qué hacer para mejorar
    - `cooldownHours: number`
    - `shareable: boolean`
  - `ROASTS: Record<RoastId, RoastDef>`, con este contenido:

    | id | kind | texto principal | tip | cooldown | compartible |
    |---|---|---|---|---|---|
    | `like_rate_high` | toast | "ahhh, cualquier cosa te viene bien, mogul" | "Así te mostramos menos. Sé selectivo con lo que te gusta." | 24 | sí |
    | `bio_empty` | profile | "bio en blanco, aura en negativo" | "Escribí algo. Lo que sea. Bueno, casi lo que sea." | 0 | sí |
    | `single_photo` | profile | "una foto sola. Misterioso o vago, no sabemos." | "Subí al menos otra foto." | 0 | sí |
    | `not_verified` | profile | "sin tilde, catfish en potencia" | "Verificate con una selfie cuando esté disponible." | 0 | no |
    | `pass_streak` | profile | "tu elo está en modo shadowban" | "Revisá tus fotos y tu bio. El mazo habla." | 0 | sí |
    | `elo_public` | profile | "te creés mucho mostrando tu elo, eh" | null | 0 | sí |
    | `match_streak` | toast | "estás ratiando al algoritmo" | null | 24 | sí |
    | `deck_empty` | toast | "te swipeaste a toda la zona. Tocá pasto." | "Ampliá la distancia o el rango de edad, o volvé más tarde." | 12 | sí |

  - `interface RoastDto { id: RoastId; text: string; tip: string | null; shareable: boolean }`
  - `pickRoast(id: RoastId, random = Math.random): RoastDto`
  - En `game.ts`:
    - `interface DeckCard { id: string; name: string; age: number; bio: string | null; distanceKm: number; photos: string[]; verified: boolean; elo: number | null }`. `elo` es null salvo que sea público.
    - `interface DeckResponse { cards: DeckCard[]; roast: RoastDto | null }`
    - `interface MatchDto { id: string; xUsername: string; name: string; photoUrl: string | null; createdAt: string }`
    - `interface SwipeResponse { match: MatchDto | null; roast: RoastDto | null }`
    - `interface EloHistoryItem { at: string; delta: number; eloAfter: number; reason: 'like_received' | 'pass_received'; counterpartElo: number }`
    - `interface EloResponse { elo: number; isPublic: boolean; history: EloHistoryItem[]; selectivity: { likeRate: number; swipes: number; penalized: boolean }; roasts: RoastDto[] }`. `history` va del más nuevo al más viejo, máximo 100.

- [ ] **Step 1:** Tests:
  - cada `RoastDef` tiene al menos un texto;
  - las de tipo `toast` tienen `cooldownHours > 0`;
  - **ningún texto contiene palabras sobre rasgos físicos.** Regex de control, que falla si aparece: `/piel|gord|flac|feo|fea|negr|marr|peso|altura|calv/i`;
  - `pickRoast('bio_empty').text === 'bio en blanco, aura en negativo'` (variante única).
- [ ] **Step 2:** Correr el test. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr el test. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(shared): roast catalog and game DTOs`.

---

### Task 4: Mazo (`GET /api/deck`)

**Files:**
- Create:
  - `apps/api/src/game/candidates.repo.ts`: consulta SQL de candidatos
  - `apps/api/src/game/rank.ts`: orden, función pura
  - `apps/api/src/game/roast.service.ts`
  - `apps/api/src/game/deck.service.ts`, `deck.controller.ts`, `game.module.ts`
  - `apps/api/test/support/seed.ts`: crea usuarios con perfil completo
- Modify: `apps/api/src/app.module.ts`
- Test:
  - `apps/api/test/game/rank.test.ts`
  - `apps/api/test/game/deck.e2e.test.ts`

**Interfaces:**
- Consumes: `distanceKm`, `ageOn`, `SELECTIVITY`, `isSelectivityPenalized`, `DeckResponse`, `pickRoast`, `ROASTS`
- Produces:
  - `seedUser(db, overrides?: Partial<NewUser> & { photos?: number }): Promise<User>`.
    - Por defecto crea un perfil completo: CABA, varón que busca mujer, nacido en 1995, rango 18–99, 50 km, 1 foto aprobada.
    - Útil en todas las tareas siguientes.
  - `interface Candidate { user: User; distanceKm: number; likedMe: boolean; penalized: boolean }`
  - `CandidatesRepo.find(me: User, limit = 200): Promise<Candidate[]>`:
    - aplica todos los filtros de Global Constraints;
    - la distancia es haversine en SQL sobre `lat`/`lng`;
    - la edad se compara contra rangos de `birthdate` calculados en TS con `ageOn`;
    - `likedMe` = existe un swipe `like` de ellos hacia mí;
    - `penalized` = resultado de `isSelectivityPenalized` sobre sus últimos 50 swipes.
  - `rankDeck(me: User, candidates: Candidate[], now: Date): Candidate[]`:
    - puntaje = `0.5 × cercaníaElo + 0.3 × actividad + 0.2 × cuentaNueva`;
    - `cercaníaElo = 1 − min(|Δelo|, 400)/400`;
    - `actividad`: 1 si estuvo activo hace ≤ 1 día, 0.5 si hace ≤ 7 días, 0.1 si hace más;
    - `cuentaNueva`: 1 si tiene < 3 días, 0 si no;
    - el puntaje se multiplica por `SELECTIVITY.visibilityFactor` si el candidato está `penalized`;
    - después se intercala: las posiciones 4, 8, 12… (base 1) se llenan con candidatos `likedMe`, en su propio orden de puntaje, mientras haya.
  - `RoastService`:
    - `shouldShow(userId: string, id: RoastId): Promise<boolean>`: respeta `cooldownHours` usando `roast_events`;
    - `record(userId, id): Promise<void>`.
  - `GET /api/deck?limit=10` (con guard; `limit` entre 1 y 20, 10 por defecto):
    - si el perfil está incompleto → `409 { error: 'profile_incomplete' }`;
    - responde `200 DeckResponse`:
      - `name` = `xName`;
      - `distanceKm` = `max(1, round(distancia))`;
      - `photos` = URLs firmadas en orden;
      - `elo` = solo si es público;
      - si no hay cartas y `shouldShow('deck_empty')`, incluye la chicana `deck_empty` y la registra.

- [ ] **Step 1:** Tests en `rank.test.ts`, con candidatos armados a mano:
  - entre dos candidatos iguales, gana el de elo más cercano;
  - el penalizado queda último aunque tenga el mismo elo;
  - con 8 candidatos de los cuales 2 tienen `likedMe`, esos 2 quedan en las posiciones 4 y 8;
  - con 0 `likedMe`, el orden es puro puntaje.
- [ ] **Step 2:** Tests en `deck.e2e.test.ts`, sembrando con `seedUser`. El usuario que pide el mazo es el que creó el login falso; antes de cada test se completa su perfil con `PATCH /api/me` y 1 foto:
  - aparece una mujer que busca varones, en CABA y de 25 años;
  - no aparece una mujer que **no** busca varones (reciprocidad de género);
  - no aparece alguien a 400 km (Córdoba) con 50 km de máximo;
  - no aparece alguien cuyo rango de edad no me incluye;
  - no aparece alguien sin fotos aprobadas;
  - no aparece un usuario suspendido;
  - no aparece alguien que ya swipeé (insertar el swipe directo en la base);
  - **la carta no incluye `xUsername` en ningún campo** (`JSON.stringify(card)` no contiene el username sembrado);
  - `elo` es null para un elo privado y es el número para uno público;
  - un perfil incompleto → 409 `profile_incomplete`;
  - con el mazo vacío viene `roast.id === 'deck_empty'` la primera vez y `null` en el segundo pedido (cooldown).
- [ ] **Step 3:** Correr `pnpm --filter api test game`. Esperado: FAIL.
- [ ] **Step 4:** Implementar.
- [ ] **Step 5:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 6:** Commit con `feat(api): ranked deck with hard filters`.

---

### Task 5: Swipe, elo y match (`POST /api/swipes`)

**Files:**
- Create:
  - `apps/api/src/game/swipe.service.ts`, `swipe.controller.ts`
  - `apps/api/src/game/elo.service.ts`
- Test: `apps/api/test/game/swipe.e2e.test.ts`

**Interfaces:**
- Consumes: `eloDelta`, `isSelectivityPenalized`, `RoastService`, `CandidatesRepo`, `SwipeResponse`, `MatchDto`
- Produces:
  - `EloService.applySwipe(tx, target: User, swiperElo: number, direction): Promise<EloEvent>`:
    - actualiza `users.elo` del target;
    - inserta el evento con `counterpartElo = swiperElo`.
  - `POST /api/swipes` con `{ targetId: uuid, direction: 'like' | 'pass' }` (con guard, rate limit de 600 por hora):
    - perfil incompleto → 409 `profile_incomplete`;
    - `targetId` igual a mí, inexistente, suspendido o con perfil incompleto → 404 `not_found`;
    - swipe repetido → 409 `already_swiped`;
    - si sale bien, en **una transacción**:
      - inserta el swipe;
      - aplica el elo al target;
      - si es like y el target ya me dio like, crea el match con el par ordenado (`onConflictDoNothing`) y lo devuelve como `MatchDto`, con el `xUsername` y la primera foto del target;
    - después de la transacción calcula las chicanas toast:
      - `like_rate_high` si mis últimos 50 swipes me penalizan;
      - `match_streak` si tengo ≥ 3 matches en las últimas 24 h;
      - las dos respetan el cooldown. Si aplican las dos, gana `match_streak`.
    - responde `200 SwipeResponse`.

- [ ] **Step 1:** Tests:
  - un like a un candidato con el mismo elo (1000) → el target queda en 1016 y su evento tiene `delta: 16`, `reason: 'like_received'` y `counterpartElo: 1000`;
  - un pass → el target queda en 984;
  - **el elo de quien swipea no cambia**;
  - like recíproco → la respuesta trae un `match` con el `xUsername` del otro, y queda **una** fila en `matches`;
  - dos likes recíprocos lanzados con `Promise.all` → sigue habiendo exactamente 1 match;
  - un swipe repetido → 409 `already_swiped`, y el elo del target no cambia;
  - swipe a sí mismo, a un id inexistente o a un suspendido → 404 `not_found`;
  - 20 likes seguidos (sembrando 20 candidatos) → la respuesta del swipe número 20 trae `roast.id === 'like_rate_high'`, y el 21 no la trae (cooldown);
  - un body inválido (`direction: 'superlike'`) → 400.
- [ ] **Step 2:** Correr el test. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Para la condición de carrera del match:
  - el swipe se inserta antes de buscar el like recíproco;
  - el match usa el único (`userAId`, `userBId`) con `onConflictDoNothing`;
  - el lado que no lo insertó lo lee después con un select.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): swipes with elo updates, matches and roasts`.

---

### Task 6: Matches, elo y chicanas de perfil (API)

**Files:**
- Create:
  - `apps/api/src/game/matches.controller.ts`, `matches.service.ts`
  - `apps/api/src/game/elo.controller.ts`
  - `apps/api/src/game/profile-roasts.ts`
- Test:
  - `apps/api/test/game/matches.e2e.test.ts`
  - `apps/api/test/game/elo.e2e.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/matches` → `MatchDto[]`: solo matches sin `unmatchedAt`, del más nuevo al más viejo.
  - `DELETE /api/matches/:id`:
    - solo para alguien que participa del match; si no → 404;
    - setea `unmatchedAt` y responde 204.
    - El par sigue excluido del mazo porque ya hay swipes de los dos lados.
  - `profileRoasts(me: User, approvedPhotos: number, lastEvents: EloEvent[]): RoastId[]`, una función pura:
    - `bio_empty` si la bio está vacía o es solo espacios;
    - `single_photo` si hay exactamente 1 foto;
    - `not_verified` si `verifiedAt` es null;
    - `elo_public` si el elo es público;
    - `pass_streak` si los últimos 10 eventos son todos `pass_received`.
  - `GET /api/me/elo` → `EloResponse`:
    - `history` con los últimos 100 eventos;
    - `selectivity` calculada sobre mis últimos 50 swipes;
    - `roasts` = `profileRoasts` pasado por `pickRoast`.

- [ ] **Step 1:** Tests:
  - después de un like recíproco, `GET /api/matches` del lado A trae el `xUsername` de B, y viceversa;
  - si A deshace el match (`DELETE`), los dos dejan de verlo;
  - un tercero que intenta deshacer el match → 404;
  - `GET /api/me/elo` después de recibir un like de alguien con elo 1340 → `history[0]` tiene `counterpartElo: 1340` y **ninguna clave del item contiene un id ni un username**: las claves son exactamente `['at','counterpartElo','delta','eloAfter','reason']`;
  - `profileRoasts`:
    - con bio `'   '` incluye `bio_empty`;
    - con 2 fotos no incluye `single_photo`;
    - con 10 pass recibidos seguidos incluye `pass_streak`;
    - con 9 pass y 1 like, no.
- [ ] **Step 2:** Correr los tests. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter api test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(api): matches, elo history and profile roasts`.

---

### Task 7: Web — mazo, match y chicanas

**Files:**
- Create:
  - `apps/web/src/api/game.ts`
  - `apps/web/src/game/Deck.tsx`, `SwipeCard.tsx`, `MatchModal.tsx`
  - `apps/web/src/game/RoastToast.tsx`
  - `apps/web/src/layout/AppLayout.tsx` (navegación inferior)
- Modify:
  - `apps/web/src/router.tsx`: las rutas protegidas usan `AppLayout`, `/app` pasa a ser el mazo, y se agregan `/matches` y `/elo`
  - `apps/web/src/routes/Landing.tsx`: si hay sesión con perfil completo, redirige a `/app`. Resuelve un pendiente menor del plan 1.
- Test:
  - `apps/web/src/game/Deck.test.tsx`
  - `apps/web/src/game/RoastToast.test.tsx`

**Interfaces:**
- Consumes: `GET /api/deck`, `POST /api/swipes`, `DeckResponse`, `SwipeResponse`, `RoastDto`
- Produces:
  - `fetchDeck(): Promise<DeckResponse>`
  - `swipe(targetId, direction): Promise<SwipeResponse>`
  - `fetchMatches()`, `unmatch(id)`, `fetchElo()` (los usa la Task 8)
  - **Deck:**
    - muestra la carta de arriba: fotos con taps a izquierda y derecha, nombre y edad, distancia ("a 5 km"), tilde si está verificado, elo si es público, bio;
    - botones con `aria-label` "Pasar" y "Me gusta";
    - teclado: flecha izquierda pasa, flecha derecha da like;
    - arrastrar con el puntero más de 100 px decide el swipe;
    - cuando quedan menos de 3 cartas, pide más.
  - **MatchModal:** "¡Match!" con el nombre, el @ visible y un link "Escribile por DM" a `https://x.com/<xUsername>` (`target="_blank"`, `rel="noopener noreferrer"`).
  - **RoastToast:** muestra `text` y `tip`, y se cierra con el botón "Ok, me la banco". El botón de compartir llega en el plan 4.
  - **Navegación inferior:** Mazo (`/app`), Matches (`/matches`), Elo (`/elo`) y Perfil (`/perfil`).

- [ ] **Step 1:** Tests, con `api/game` mockeado:
  - el mazo muestra la primera carta con "Ana, 25" y "a 3 km";
  - el @ no aparece en la carta;
  - clic en "Me gusta" → llama a `swipe(id, 'like')` y muestra la segunda carta;
  - la flecha izquierda → llama a `swipe(id, 'pass')`;
  - si `swipe` devuelve un match → aparece "¡Match!" con un link a `https://x.com/ana_x`;
  - si `swipe` devuelve un roast → aparece su texto;
  - si `fetchDeck` devuelve `cards: []` y un roast `deck_empty` → aparece "te swipeaste a toda la zona. Tocá pasto.";
  - `RoastToast` se cierra con "Ok, me la banco".
- [ ] **Step 2:** Correr `pnpm --filter web test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm --filter web test`. Esperado: PASS.
- [ ] **Step 5:** Commit con `feat(web): deck, match modal and roast toasts`.

---

### Task 8: Web — matches y "Tu elo"

**Files:**
- Create:
  - `apps/web/src/routes/Matches.tsx`
  - `apps/web/src/routes/Elo.tsx`
  - `apps/web/src/game/EloChart.tsx`: SVG inline, sin librería
  - `apps/web/src/game/eloText.ts`
- Test:
  - `apps/web/src/routes/Matches.test.tsx`
  - `apps/web/src/routes/Elo.test.tsx`
  - `apps/web/src/game/eloText.test.ts`

**Interfaces:**
- Produces:
  - `eloEventText(item: EloHistoryItem): string`:
    - like recibido: `"Alguien con elo 1340 te dio like: +12"`;
    - pass recibido: `"Alguien con elo 1340 te pasó: -8"`.
  - **Matches:** lista con foto, nombre, @ y "Escribile por DM". El botón "Deshacer match" pide confirmación con `window.confirm`. Sin matches muestra *"Cero matches. El algoritmo no es, sos vos. (Bueno, a veces es el algoritmo.)"*
  - **Elo:**
    - el número grande;
    - el gráfico de la evolución, armado con `history` invertido;
    - las chicanas de perfil como tarjetas, con su tip;
    - la selectividad: *"Diste like al 82% de tus últimos 50 swipes"* y, si estás penalizado, *"Te estamos mostrando menos"*;
    - el historial con `eloEventText`;
    - la sección "Cómo funciona", que explica K, los filtros, el orden y la selectividad **leyendo las constantes de `ELO` y `SELECTIVITY`**, sin números escritos a mano.

- [ ] **Step 1:** Tests:
  - `eloEventText` con los dos ejemplos de arriba;
  - Elo:
    - muestra "Te estamos mostrando menos" cuando `penalized` es true;
    - muestra el texto de `bio_empty` cuando viene en `roasts`;
    - "Cómo funciona" contiene "32", porque lo lee de `ELO.k`;
  - Matches:
    - lista vacía → muestra el texto de cero matches;
    - con un match → hay un link a `https://x.com/ana_x`.
- [ ] **Step 2:** Correr el test. Esperado: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `pnpm test && pnpm typecheck && pnpm lint`. Esperado: PASS.
- [ ] **Step 5:** Prueba en navegador: sembrar 6 usuarios y recorrer swipe → match → `/matches` → `/elo` en un viewport de celular.
- [ ] **Step 6:** Commit con `feat(web): matches list and elo screen`.
