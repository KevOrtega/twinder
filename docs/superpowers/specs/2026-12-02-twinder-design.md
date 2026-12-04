# Twinder — Documento de diseño (v1)

![Logo de Twinder](../../assets/logo.png)

- **Fecha:** 2026-12-02
- **Estado:** borrador para aprobación
- **Repo:** `KevOrtega/twinder`
- **Fuente de verdad:** este documento, en el repo. Notion (página "Twinder") funciona como portada con un resumen y un link acá, y no se edita la especificación allá.

---

## 1. Qué es y por qué

Twinder es una app de citas estilo Tinder **para gente de X (Twitter)**. Se entra con la cuenta de X y el resto funciona como una app de swipe: cartas, like / pass, match.

**El diferencial no es técnico: es el tono y la transparencia.**

- **Tono satírico con jerga twittera.** La app se burla del usuario, en la cara, como lo haría un tweet ácido. Ejemplo canónico: si das like a todo, salta *"ahhh, cualquier cosa te viene bien, mogul"*.
- **Transparencia total del algoritmo.** Tinder es una caja negra "para no herir susceptibilidades". Twinder es la vida real, donde toca bancarse los golpes: el usuario ve su **elo**, sabe por qué sube o baja y la app le avisa cuando hace algo que lo perjudica.

### Éxito de la v1

Las dos cosas pesan igual:

1. **Viralidad en X.** Que la gente capture y comparta las chicanas y su elo.
2. **Matches reales.** Que la gente haga match y efectivamente se escriba por DM de X.

---

## 2. Objetivos, no-objetivos y anti-objetivos

### Objetivos (v1)

- Login exclusivamente con OAuth 2.0 de X.
- Perfil con fotos, edad, bio y verificación opcional con selfie.
- Swipe (like / pass) con un algoritmo de recomendación basado en el de Tinder.
- Elo visible para el usuario, con el historial y el motivo de cada cambio.
- Chicanas satíricas disparadas por el comportamiento del usuario.
- Match → se revela el @ de X de ambos y la charla sigue por DM de X.
- Compartir en X (chicanas, elo) sin usar la API de X.
- Bloquear y reportar, con un panel de moderación mínimo.
- Web responsive, usable desde el navegador del celular. Gratis.

### No-objetivos (v1)

Ver también §12, "Para más adelante".

- App móvil nativa. Tampoco PWA: es una **web común**.
- Chat dentro de Twinder.
- Monetización de cualquier tipo.
- Usar cualquier endpoint de la API de X más allá del OAuth y el perfil del usuario autenticado: nada de followers, tweets ni DMs vía API.

### Anti-objetivos (si pasa esto, fracasó aunque funcione)

- **Burlarse de lo que el usuario ES en lugar de lo que HACE.** Nunca chicanas sobre rasgos físicos, color de piel, etnia, peso, discapacidad, género, orientación, religión ni ningún rasgo protegido. Nunca puntuar el atractivo de las fotos. La sátira apunta a comportamientos que el usuario puede cambiar (swipear todo, bio vacía, fotos sin cara, rechazos acumulados).
- **Que la visibilidad se compre.** Va contra la transparencia, que es el diferencial.
- **Que el elo público se vuelva una herramienta de acoso.** Por eso es privado por defecto.
- **Caja negra.** Si un factor afecta lo que ves o tu elo y el usuario no lo puede saber, está mal.

---

## 3. Restricciones

- **API de X:** solo OAuth 2.0 (Authorization Code + PKCE) y `GET /2/users/me`. Datos disponibles: id, nombre, @username, foto de perfil, bio (`description`) y estado de verificación de X. No hay fecha de nacimiento ni email garantizado.
- **Datos personales (Argentina, Ley 25.326):** la selfie de verificación es un **dato biométrico sensible**. Se usa solo para comparar y se **borra apenas termina la verificación**. La ubicación se guarda aproximada. Hay que tener política de privacidad y términos, con consentimiento explícito para la selfie.
- **Mayores de 18:** la edad es autodeclarada (fecha de nacimiento) y se bloquea el registro de menores.
- **Idioma y público:** español con jerga argentina / twittera. Sin i18n en la v1.
- **Costo:** la v1 es gratis para el usuario. Los costos variables son la comparación facial (por verificación) y la moderación de imágenes (por foto).

---

## 4. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **1. Next.js todo en uno** | Un solo proyecto, lo más rápido de construir. | La futura app móvil obliga a separar la API después. |
| **2. Frontend y backend separados** ✅ | La API sirve desde el día uno a la web y a la futura app móvil. Separación clara. | Dos apps y dos deploys, más trabajo inicial. |
| **3. Supabase + frontend** | Lo más rápido para tener algo andando. | La lógica de elo y matching queda repartida, y hay dependencia de la plataforma. |

**Elegido: 2.** Kevin lo eligió por preferencia de developer y por la app móvil futura.

---

## 5. Stack

- **Monorepo** con pnpm workspaces:
  - `apps/web`: React + Vite + TypeScript, TanStack Query, Tailwind CSS.
  - `apps/api`: **NestJS** + TypeScript, Postgres con **Drizzle ORM**.
  - `packages/shared`: tipos y DTOs compartidos entre web y api, y el catálogo de chicanas.
- **Tests:** Vitest.
- **Infra:** Railway: servicio `api`, servicio `web`, Postgres y un bucket S3-compatible para fotos.
- **Postgres con pgvector:** se usa desde el inicio una imagen de Postgres que incluye la extensión pgvector, para no migrar la base cuando lleguen los embeddings (§12). En la v1 **no** se crean columnas `vector` ni lógica de embeddings.

### Por qué Drizzle

- La consulta central (armado del mazo) es SQL complejo: filtros de distancia, edad, género en dos direcciones, bloqueos y swipes previos, y orden por elo y actividad. Drizzle se escribe casi como SQL y mantiene los tipos.
- Soporta columnas `vector` de pgvector de forma nativa, para cuando lleguen los embeddings.
- Alternativas descartadas:
  - **Prisma:** mejor experiencia en lo básico, pero obliga a usar SQL crudo sin tipos en consultas como el mazo y no soporta pgvector de forma nativa.
  - **TypeORM:** es el más integrado con NestJS, pero está estancado y tiene bugs conocidos.
- No tiene módulo oficial de NestJS: se integra con un provider propio.
- **Servicios externos:** a elección del builder (§14):
  - comparación facial para la selfie
  - moderación automática de imágenes

---

## 6. Flujos del usuario

### 6.1 Onboarding

1. Landing con el logo y "Entrar con X".
2. OAuth de X. Al volver se crea el usuario con los datos de `/2/users/me`.
3. Completar el perfil:
   - **Fecha de nacimiento** (obligatoria, +18).
   - **Género** y **a quién busca**.
   - **Fotos:** de 1 a 6. La foto de perfil de X se ofrece como primera foto importable.
   - **Bio:** se precarga con la bio de X y es editable.
   - **Ubicación:** se pide la geolocalización del navegador. Si el usuario la niega, puede elegir su ciudad a mano.
4. Ofrecer (no obligar) la verificación con selfie.
5. Al mazo de cartas.

### 6.2 Swipe

- Una carta muestra:
  - fotos (carrusel)
  - nombre y edad
  - bio
  - distancia aproximada ("a 5 km")
  - tilde de verificado, si corresponde
  - elo, solo si el usuario lo hizo público
- Acciones: **like**, **pass** y menú (**bloquear / reportar**).
- El @ de X **no** se muestra en la carta. Se revela recién con el match.

### 6.3 Match

- Si los dos se dieron like → pantalla de match con el @ de X de cada uno y un botón **"Escribile por DM"** que abre `https://x.com/<username>` (o el link de DM de X, si es usable).
- Lista de matches con el @ y el botón para abrir X.
- Deshacer match: el match desaparece para los dos y funciona como un bloqueo.

### 6.4 Elo

- Pantalla "Tu elo":
  - el número
  - un gráfico de la evolución
  - el **historial de eventos**, con el motivo de cada cambio en lenguaje satírico
- Toggle **"Hacer público mi elo"** (privado por defecto).

### 6.5 Verificación con selfie (opcional)

1. Consentimiento explícito (dato biométrico).
2. Selfie con la cámara del navegador.
3. Se compara, a través del servicio externo, con **cada** foto aprobada que todavía no esté verificada.
4. Resultado, **por foto**:
   - Cada foto que coincide gana su propia tilde.
   - El perfil tiene el check de verificado mientras tenga **al menos una foto verificada**. Así no se exige que todas las fotos muestren la cara, y quien mira el perfil sabe cuáles son reales.
   - Si ninguna coincide: aviso, y se puede reintentar con un límite de intentos.
   - En todos los casos, **la selfie se borra**.
5. Una foto nueva entra sin tilde y se puede verificar con otro intento. Borrar una foto, o que moderación la oculte, saca el check del perfil solo si era la última verificada.

### 6.6 Compartir en X

- Las chicanas y los hitos de elo tienen un botón **"Compartir en X"**. Abre el web intent de X (`https://x.com/intent/post?text=...&url=...`) con texto prearmado y un link a Twinder.
- El link lleva una imagen Open Graph generada por el servidor, con el logo y la chicana o el elo, para que se vea como tarjeta en el timeline.
- No usa la API de X.

### 6.7 Bloquear y reportar

- **Bloquear:** la otra persona desaparece para siempre en las dos direcciones.
- **Reportar:** motivo y comentario opcional. Además bloquea automáticamente.
- **Panel de moderación** (solo admin, Kevin al inicio):
  - lista de reportes
  - ver el perfil reportado
  - acciones: desestimar, ocultar una foto, suspender al usuario

---

## 7. Algoritmo de recomendación

### 7.1 Base (cómo lo hace Tinder, resumido)

Tinder no publica su algoritmo. Lo que se sabe por su blog, entrevistas y análisis externos:

- **Filtros duros:** distancia, edad y género.
- **Prioridad a usuarios activos.**
- **Aprendizaje del comportamiento** (embeddings tipo "TinVec").
- **Penalización a quien da like a todo** (selectividad).
- **Mezcla de perfiles que ya te dieron like**, para provocar matches.
- **Impulso a cuentas nuevas.**
- **Visibilidad paga** (Boost, Super Like).
- Antes de ~2019 usaba un **elo** de deseabilidad. Hoy dice que ya no.

**Críticas principales:**

- Los populares concentran los likes.
- Caja negra.
- Visibilidad comprable.
- Swipear sin pensar.

### 7.2 Twinder: misma base, sin caja negra y sin pago

**Candidatos** (filtros duros):

- dentro de la distancia máxima del que busca
- edad dentro de su rango
- género compatible **en las dos direcciones**
- sin bloqueo entre ambos
- no swipeado antes por el que busca
- no suspendido

**Orden** (puntaje compuesto, todos los factores son explicables al usuario):

1. **Interés mutuo:** perfiles que ya te dieron like, intercalados con una tasa fija (por ejemplo 1 de cada 4 cartas, a decidir por el builder).
2. **Cercanía de elo:** se priorizan elos parecidos al tuyo.
3. **Actividad:** más peso a quien estuvo activo recientemente.
4. **Impulso de cuenta nueva:** durante los primeros días.
5. **Penalización por selectividad:** quien da like a casi todo aparece menos en los mazos de los demás.

Fuera de la v1: los embeddings tipo TinVec (ver §12).

### 7.3 Elo

- Todos arrancan en **1000** (valor exacto a decisión del builder).
- **Recibir un like** sube tu elo. Sube más si el que te likeó tiene un elo más alto que el tuyo (fórmula tipo Elo).
- **Recibir un pass** lo baja, menos si el que te pasó tiene un elo mucho más alto.
- **Selectividad:** si tu tasa de likes en una ventana reciente supera un umbral (por ejemplo, más del 80% en los últimos 50 swipes), tu elo **no baja**, pero tu visibilidad se reduce mientras siga así, y te salta la chicana. La penalización es explicable y reversible.
- Cada cambio de elo se guarda como un evento con un motivo legible ("Alguien con elo 1340 te dio like: +12").

**Privacidad del historial:** el historial muestra el elo de la contraparte, **nunca su identidad**:

- **Pass recibidos:** nunca se dice quién fue, para no habilitar represalias.
- **Likes recibidos:** tampoco se revela quién fue antes del match. Eso es justamente lo que Tinder vende y arruinaría el swipe.

**Transparencia:** la pantalla de elo incluye una sección "Cómo funciona" con la fórmula y los factores de visibilidad, explicados en lenguaje claro y con tono satírico.

---

## 8. Chicanas (sistema satírico)

### 8.1 Reglas de contenido (obligatorias)

- Apuntan a **comportamientos**, nunca a rasgos (ver anti-objetivos).
- Usan jerga twittera argentina: mogul, ratio, shadowban, aura, ninguneo, "no la vio", etc.
- Siempre dicen **qué hacer para mejorar** cuando el comportamiento perjudica al usuario.
- Viven en un **catálogo editable** en `packages/shared`: id, disparador, textos con variantes, cooldown y si son compartibles. Así se pueden sumar o cambiar sin tocar lógica.

### 8.2 Disparadores v1 (ejemplos)

| Disparador | Ejemplo de texto |
|---|---|
| Tasa de likes > umbral | "ahhh, cualquier cosa te viene bien, mogul. Así te mostramos menos, sé selectivo." |
| Bio vacía | "bio en blanco, aura en negativo" |
| Una sola foto | "una foto sola. Misterioso o vago, no sabemos." |
| Sin verificar (en el propio perfil) | "sin tilde, catfish en potencia" |
| Muchos pass recibidos seguidos | "tu elo está en modo shadowban" |
| Elo público | "te creés mucho mostrando tu elo, eh" |
| Racha de matches | "estás ratiando al algoritmo" |
| Mazo vacío | "te swipeaste a toda la zona. Tocá pasto." |

### 8.3 Comportamiento

- Se muestran como toasts o modales, con cooldown para no ser spam.
- Las marcadas como compartibles tienen el botón "Compartir en X".

---

## 9. Modelo de datos (borrador)

- **users**
  - id, x_user_id (único), x_username, x_name, x_profile_image_url
  - birthdate, gender, interested_in (array), bio
  - location (lat/lng aproximadas, redondeadas a ~1 km, + ciudad)
  - max_distance_km, age_min, age_max
  - elo, elo_public (bool, default false)
  - verified_at (nullable), last_active_at, created_at
  - status (active / suspended), role (user / admin)
- **photos**
  - id, user_id, storage_key, position (1 a 6)
  - moderation_status (pending / approved / rejected), created_at
- **swipes**
  - id, swiper_id, swiped_id, direction (like / pass), created_at
  - único (swiper_id, swiped_id)
- **matches**
  - id, user_a_id, user_b_id, created_at, unmatched_at (nullable)
- **elo_events**
  - id, user_id, delta, elo_after, reason_code, counterpart_elo, created_at
  - no guarda el id de la contraparte
- **blocks**
  - blocker_id, blocked_id, created_at
- **reports**
  - id, reporter_id, reported_id, reason, comment, status, resolved_by, created_at
- **roast_events** (chicanas mostradas, para cooldowns)
  - id, user_id, roast_id, shown_at, shared (bool)
- **verification_attempts**
  - id, user_id, result, created_at
  - nunca guarda la imagen

---

## 10. API (borrador, REST)

- **Auth**
  - `GET /auth/x`
  - `GET /auth/x/callback`
  - `POST /auth/logout`
  - Sesión con cookie httpOnly. El frontend y la API comparten dominio o usan CORS con credenciales.
- **Perfil**
  - `GET /me`
  - `PATCH /me`
  - `POST /me/photos`
  - `DELETE /me/photos/:id`
  - `PATCH /me/photos/order`
- **Verificación**
  - `POST /me/verification` (multipart, con la selfie)
- **Swipe**
  - `GET /deck` (próximas N cartas)
  - `POST /swipes` `{ targetId, direction }` → `{ match?, roast?, eloChange? }`
- **Matches**
  - `GET /matches`
  - `DELETE /matches/:id`
- **Elo**
  - `GET /me/elo` (valor, serie e historial)
- **Seguridad**
  - `POST /blocks`
  - `POST /reports`
- **Compartir**
  - `GET /share/:shareId`: página con meta OG
  - `GET /og/:shareId.png`: imagen
- **Admin**
  - `GET /admin/reports`
  - `POST /admin/reports/:id/resolve`
  - `POST /admin/users/:id/suspend`

---

## 11. Calidad y operación

- **Tests:**
  - unitarios para el cálculo de elo, la selectividad, el armado del mazo y los disparadores de chicanas
  - de integración para la API
- **Rate limiting** en swipes y uploads.
- **Fotos:**
  - límite de tamaño
  - se eliminan los metadatos EXIF (que incluyen la ubicación)
  - se sirven por URL firmada o CDN
- **Despliegue:**
  - Railway, con entornos `staging` y `production`.
  - Las ramas se mergean a `main` solo vía PR (ver ruleset del repo).

---

## 12. Para más adelante (decisiones pospuestas)

- **Chat propio dentro de Twinder.** En la v1 el match revela el @ y la charla sigue en los DMs de X.
- **Chicanas posteriores al match:** dejar en visto, "hola" seco, matches sin conversación. Requiere el chat propio.
- **Twinder Blue:** parodia de X Premium. Pagás y te sale una tilde con el cartel "pagó para que lo quieran". Es chiste y fuente de ingresos.
- **App móvil nativa** (React Native, reutilizando `packages/shared`). La API ya queda separada para esto.
- **Embeddings de comportamiento** (tipo TinVec) para el orden del mazo, guardados con pgvector (la extensión ya está disponible desde la v1).
- **Usar más endpoints de la API de X** (intereses, follows en común), si el costo lo justifica.
- **Internacionalización** y otras jergas.

---

## 13. Decisiones tomadas por Claude (a revisar)

- Público hispanohablante con jerga argentina.
- 1 a 6 fotos. La foto de X se puede importar. La bio de X precarga la de Twinder.
- Edad autodeclarada con fecha de nacimiento, +18.
- Ubicación aproximada (~1 km), con alternativa de elegir ciudad a mano.
- Moderación automática de fotos con un servicio externo.
- Selfie: se borra después de la verificación. La tilde se pierde si cambian las fotos.
- Bloquear y reportar, con un panel de moderación mínimo (admin: Kevin).
- Compartir en X vía web intent, con imagen OG generada por el servidor.
- El historial de elo no revela identidades, solo el elo de la contraparte.
- La penalización por selectividad reduce visibilidad y no resta elo.
- Elo inicial 1000.
- El @ de X queda oculto en la carta y se revela recién con el match.
- Géneros: hombre, mujer y no binario. "A quién busca" es de selección múltiple.
- El rol admin se asigna por variable de entorno con el `x_user_id` de Kevin.

### Prerrequisitos y riesgos

- **Prerrequisito:** crear una app en el portal de desarrolladores de X (OAuth 2.0, tipo "Web App"), con las URLs de callback de staging y producción.
- **Riesgo a verificar antes de arrancar:** que el tier de la API de X disponible permita OAuth 2.0 y `GET /2/users/me` con los límites que necesita el login. X cambió sus precios y tiers varias veces.

---

## 14. Queda a criterio del builder

- Proveedor de comparación facial y de moderación de imágenes (por ejemplo AWS Rekognition o similares), cuidando el costo.
- Librería de OAuth en NestJS (Passport con estrategia OAuth2 + PKCE, u otra).
- Constantes del algoritmo: K de elo, umbral y ventana de selectividad, pesos del orden, tasa de intercalado de likes recibidos y duración del impulso de cuenta nueva.
- Diseño visual: debe usar la paleta del logo (celeste `#1DA1F2`-ish y rosa).
- Librería de generación de imágenes OG.
- Estructura interna de módulos de NestJS.
