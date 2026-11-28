# DiagramLab Backend

API REST para usuarios, proyectos, diagramas y preparación de exportación.

- Java 21 (target de compilación)
- Spring Boot 4.2.0 (WebMVC, Data JPA, Security, Validation, Actuator)
- PostgreSQL 16 + Flyway
- Springdoc OpenAPI 3.2.1
- Autenticación con sesión HTTP (cookie HttpOnly + CSRF) y HTTP Basic como compatibilidad; contraseñas BCrypt

## Puesta en marcha

```bash
cp .env.example .env
docker compose up -d postgres   # solo la base de datos
mvn spring-boot:run
```

Para levantar también la API en contenedor: `docker compose up -d --build`. El servicio `api`
espera a que PostgreSQL esté sano antes de arrancar. El stack de desarrollo arranca `postgres` y
`api`; `docker compose --profile prod up -d --build` añade el servicio `web` (SPA con nginx y TLS
montado desde el host). No arranques `prod` sin certificados reales; la guía completa está en
`docs/DESPLIEGUE.md`.

La API queda en `http://localhost:8081`. Swagger UI: `http://localhost:8081/swagger-ui.html`.
Health check: `http://localhost:8081/actuator/health`.

Los puertos por defecto son `8081` (API) y `55432` (PostgreSQL) para evitar colisiones con otros
servicios locales. Se pueden cambiar con `SERVER_PORT` y `DIAGRAMLAB_DB_PORT`/`DIAGRAMLAB_DB_URL`.
Todas las variables de entorno propias usan el prefijo `DIAGRAMLAB_` para no interferir con
variables genéricas `DB_*` de otros proyectos.

El esquema se crea automáticamente con Flyway (`V1__init.sql`, `V2__collaboration.sql` y
`V3__unique_diagram_versions.sql`) y Hibernate se ejecuta en modo `validate`. V3 elimina snapshots
duplicados históricos y añade `uq_diagram_versions_diagram_version UNIQUE (diagram_id,
version_number)`. El documento completo del diagrama se persiste en la columna `content JSONB`.
Procedimientos de backup y restore: `docs/RUNBOOK_DATOS.md`.

### CORS

Los orígenes permitidos se configuran con `DIAGRAMLAB_CORS_ALLOWED_ORIGINS` (separados por comas).
Por defecto se aceptan `http://localhost:5173` y `http://localhost:4173`, con credenciales y
métodos `GET`, `POST`, `PUT`, `PATCH`, `DELETE` y `OPTIONS`, y admite la cabecera `X-XSRF-TOKEN`.
En desarrollo el frontend Vite proxya `/api` a esta API, por lo que CORS solo es necesario cuando
se usa `VITE_API_BASE_URL` con otra URL. La resolución de comentarios (`PATCH .../resolve`) está
incluida en esa matriz.

### Sesión, CSRF, share y variables propias

- `DIAGRAMLAB_SESSION_SECURE` (por defecto `false`): añade `Secure` a la cookie de sesión y a la
  cookie CSRF. En producción (`application-prod.yml`) se fuerza a `true`.
- `DIAGRAMLAB_SESSION_COOKIE_NAME` (por defecto `JSESSIONID`): nombre de la cookie de sesión.
- `DIAGRAMLAB_SESSION_SAME_SITE` (por defecto `Strict`): atributo `SameSite` de la cookie de sesión
  y de la cookie CSRF.
- `DIAGRAMLAB_CORS_ALLOWED_ORIGINS`: orígenes permitidos, separados por comas.
- `DIAGRAMLAB_SHARE_BASE_URL` (por defecto `http://localhost:5173`, obligatorio en `prod`): base
  pública usada por `POST /api/v1/diagrams/{id}/shares` para devolver
  `<base>/editor/{diagramId}#share={token}`. Debe apuntar al **frontend**, no a la API.
- `DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS` (por defecto `7`): caducidad aplicada cuando un share
  se crea sin `expiresAt`.
- `DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS` (por defecto `60`) y
  `DIAGRAMLAB_SHARE_RATE_LIMIT_WINDOW_SECONDS` (por defecto `60`): límite de peticiones por IP en
  `/api/v1/shared/**`. Al superarse se responde `429` con `Retry-After`.
  El contador es **en memoria y por instancia JVM**; en producción conviene detrás de un proxy que
  sobrescriba `X-Forwarded-For` y, si hay varias réplicas, usar un almacén compartido.

Todas las respuestas incluyen `Referrer-Policy: no-referrer` para no filtrar URLs compartidas.

La cookie de sesión es `HttpOnly`, tiene `Path=/` y se crea al iniciar sesión. El token CSRF se
publica en la cookie legible `XSRF-TOKEN` y en `GET /api/v1/auth/csrf`; las peticiones de escritura
con sesión deben devolverlo en la cabecera `X-XSRF-TOKEN`. Los métodos seguros (GET, HEAD, OPTIONS,
TRACE) no requieren token. El registro (`POST /api/v1/users`) y el inicio de sesión
(`POST /api/v1/auth/login`) tampoco lo requieren: aún no hay sesión que proteger y la cookie se
emite con `SameSite=Strict`. Las peticiones con `Authorization: Basic ...` tampoco lo requieren: el
navegador no puede adjuntar esa cabecera automáticamente, por lo que no son vulnerables a CSRF y se
conserva la compatibilidad con curl y pruebas.

Si no hay sesión o las credenciales son inválidas, la respuesta es un `ProblemDetail` con
`type`, `title`, `status`, `detail` y `path`. Lo mismo ocurre con los `403` del filtro de seguridad.

## Observabilidad

Actuator expone `health`, `info` y `prometheus` (`GET /actuator/prometheus`). No hay un puerto de
gestión separado: el scrape debe autenticarse con sesión o HTTP Basic y no debe publicarse
directamente a Internet. Todas las métricas llevan la etiqueta constante `application=diagramlab`.

`RequestObservationFilter` añade `X-Request-ID` a cada respuesta (reutiliza un valor entrante válido
de 1 a 64 caracteres alfanuméricos, `-` o `_`; si no, genera un UUID) y registra:

- `diagramlab.http.requests` — contador con etiquetas `method`, `status`, `path` y `outcome`
  (`1xx`…`5xx`).
- `diagramlab.http.duration` — temporizador con las mismas etiquetas.
- Un log `INFO` estructurado con `requestId`, `method`, `path`, `status` y `durationMs`.

Los paths se sanitizan antes de usarse como etiqueta o campo de log: UUID → `{id}`, token de
`/api/v1/shared/` → `{token}`, email → `{email}` y segmentos opacos largos → `{opaque}`. Nunca se
registran query string, IP, correos, bodies ni tokens sin sanitizar. `/actuator/` y `/ws` quedan
fuera del filtro para no medir scrapes ni el handshake STOMP.

El endpoint y el filtro están cubiertos por 13 tests unitarios. No se ha verificado un scrape real
con Prometheus: queda como comprobación pendiente del despliegue.

## Pruebas

```bash
mvn test
```

Incluye pruebas unitarias y de integración con Testcontainers/PostgreSQL 16. Estas últimas se
omiten automáticamente si Docker no está disponible: en la verificación final con Docker fueron
**151 pruebas, 0 fallos, 0 errores y 0 omitidas**. En CI se ejecutan contra la base real (migraciones
Flyway V1/V2/V3, roundtrip JSONB, bloqueo optimista, historial, permisos y CSRF); el job `backend`
falla si aparece alguna prueba omitida. **Omitida no significa superada.**

## Endpoints

Público:

- `POST /api/v1/users` — registro de usuario.
- `POST /api/v1/auth/login` — inicia sesión con `{email, password}`; responde `{email, name}` y crea
  la cookie de sesión. Credenciales inválidas: `401`.
- `GET /api/v1/auth/csrf` — devuelve `{token, headerName, cookieName}` y publica la cookie
  `XSRF-TOKEN`.

Actuator (sin puerto separado):

- `GET /actuator/health` — permitido sin autenticación; usado por los healthchecks.
- `GET /actuator/info` y `GET /actuator/prometheus` — requieren sesión o HTTP Basic. El scrape de
  Prometheus debe configurar credenciales o una regla explícita de seguridad.

Requieren autenticación (sesión por cookie o HTTP Basic con email y contraseña):

- `GET /api/v1/auth/me` — devuelve `{email, name}` de la sesión activa; sin sesión: `401`.
- `POST /api/v1/auth/logout` — invalida la sesión y responde `204`.

- `POST /api/v1/projects`
- `GET /api/v1/projects`
- `GET /api/v1/projects/{id}`
- `POST /api/v1/diagrams`
- `GET /api/v1/diagrams?projectId=<uuid>` — resúmenes de los diagramas de un proyecto.
- `GET /api/v1/diagrams/{id}`
- `PUT /api/v1/diagrams/{id}`
- `DELETE /api/v1/diagrams/{id}`
- `POST /api/v1/diagrams/{id}/export` — preparación de exportación.
- `GET /api/v1/diagrams/{id}/export/svg?background=transparent|white` — SVG vectorial generado en
  servidor (`image/svg+xml`).
- `GET /api/v1/diagrams/{id}/versions` y `POST /api/v1/diagrams/{id}/versions/{versionId}/restore`
  — historial (últimos 20 snapshots) y restauración.
- `GET|POST /api/v1/diagrams/{id}/comments`, `PATCH /api/v1/diagrams/{id}/comments/{commentId}/resolve`
  y `DELETE /api/v1/diagrams/{id}/comments/{commentId}` — comentarios.
- `GET|POST /api/v1/diagrams/{id}/shares` y `DELETE /api/v1/diagrams/{id}/shares/{shareId}` — enlaces
  compartidos con roles `VIEWER`, `COMMENTER` y `EDITOR`.

Los listados `GET /api/v1/projects` y `GET /api/v1/diagrams?projectId=...` devuelven la lista
completa si no se envían `page`/`size`; con ambos parámetros devuelven
`{items, total, page, size}` (`size` entre 1 y 100).

Públicos mediante token (sin sesión). Los cuatro están sujetos al límite de 60 peticiones por IP y
minuto; al excederse devuelven `429` con `ProblemDetail`, `Cache-Control: no-store` y `Retry-After`:

- `GET /api/v1/shared/{token}/diagram`
- `GET /api/v1/shared/{token}/role` — devuelve `{"role":"VIEWER"|"COMMENTER"|"EDITOR"}`.
- `GET|POST /api/v1/shared/{token}/comments`
- `PUT /api/v1/shared/{token}/diagram` — requiere rol `EDITOR`; admite `expectedVersion`.

Tiempo real: endpoint STOMP `/ws` (orígenes configurados en `diagramlab.cors.allowed-origins`).
Destinos: `/app/diagram/{id}/presence.join|presence.leave|cursor|update` y suscripciones a
`/topic/diagram/{id}/presence|cursor|update`. La conexión exige sesión o `X-Share-Token`; los roles
se detallan abajo.

### Enlaces compartidos y roles

- `POST /api/v1/diagrams/{id}/shares` devuelve `{id, token, role, url, expiresAt}`. La `url` es
  `<DIAGRAMLAB_SHARE_BASE_URL>/editor/{diagramId}#share={token}`, configurable para que apunte al
  frontend real. El token viaja en el fragmento para no aparecer en historial, logs ni `Referer`.
  El frontend sigue aceptando enlaces antiguos con `?share={token}` por compatibilidad.
- Si el share se crea sin `expiresAt`, caduca a los 7 días por defecto
  (`DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS`).
- Los cuatro endpoints públicos anteriores responden con `Cache-Control: no-store`. Un token
  caducado devuelve `403` con `ProblemDetail`; un exceso de peticiones devuelve `429` con
  `Retry-After`.
- `DiagramResponse` incluye el campo `version`. `PUT /api/v1/diagrams/{id}` y
  `PUT /api/v1/shared/{token}/diagram` aceptan `expectedVersion` opcional; si la versión es
  obsoleta, responden `409` para que el cliente recargue o restaure antes de reintentar.
- En WebSocket el propietario siempre puede publicar. Con un token válido, los tres roles pueden
  suscribirse; `COMMENTER` y `EDITOR` pueden enviar `presence.join`, `presence.leave` y `cursor`;
  solo `EDITOR` puede enviar `update`. Un `VIEWER` que intenta publicar recibe `ACCESS_DENIED`.
- Si un usuario autenticado no propietario aporta además un token válido, se aplica el rol del
  token. Cualquier otra acción bajo `/app/diagram/{id}/...` se deniega.

Todos los recursos se filtran por propietario: un proyecto o diagrama ajeno devuelve `403`,
y uno inexistente devuelve `404`. Los errores usan el formato RFC 7807 (`ProblemDetail`).

Los tipos de diagrama aceptados en `type` son `SOFTWARE_ARCHITECTURE`, `UML_CLASS`, `MIND_MAP`,
`GENERIC`, `CLOUD_INFRASTRUCTURE` y `DATABASE_ERD`. El campo `content` es un `String` con JSON:
se admite tanto `{nodes, edges}` en la raíz como el envelope canónico del frontend
(`{version, schemaVersion, id, name, engine, snapshot: {nodes, edges, viewport}, ...}`). En ambos
casos se exigen arrays `nodes`/`edges` y se rechazan ids duplicados.

## Ejemplos con curl

```bash
AUTH='ana@example.com:password123'
COOKIES=/tmp/diagramlab-cookies.txt

# Registro (solo una vez)
curl -i -X POST http://localhost:8081/api/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ana","email":"ana@example.com","password":"password123"}'

# Inicio de sesión por cookie (alternativa a -u en el resto de peticiones)
curl -i -c "$COOKIES" -X POST http://localhost:8081/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","password":"password123"}'

# Token CSRF para peticiones de escritura con la sesión
CSRF_TOKEN=$(curl -s -b "$COOKIES" -c "$COOKIES" http://localhost:8081/api/v1/auth/csrf | jq -r .token)
curl -s -b "$COOKIES" -c "$COOKIES" http://localhost:8081/api/v1/auth/me
# En una petición POST/PUT/DELETE con sesión añadir: -H "X-XSRF-TOKEN: $CSRF_TOKEN"
# Cerrar sesión: curl -i -b "$COOKIES" -c "$COOKIES" -H "X-XSRF-TOKEN: $CSRF_TOKEN" -X POST http://localhost:8081/api/v1/auth/logout

# Proyecto
PROJECT_ID=$(curl -s -u "$AUTH" -X POST http://localhost:8081/api/v1/projects \
  -H 'Content-Type: application/json' \
  -d '{"name":"Proyecto A","description":"Ejemplo"}' | jq -r .id)

# Diagrama
CONTENT='{"version":1,"nodes":[{"id":"n1","type":"service","position":{"x":0,"y":0},"data":{}}],"edges":[],"viewport":{"x":0,"y":0,"zoom":1}}'
DIAGRAM_ID=$(curl -s -u "$AUTH" -X POST http://localhost:8081/api/v1/diagrams \
  -H 'Content-Type: application/json' \
  -d "{\"name\":\"Arquitectura\",\"type\":\"SOFTWARE_ARCHITECTURE\",\"projectId\":\"$PROJECT_ID\",\"content\":$CONTENT,\"schemaVersion\":1}" \
  | jq -r .id)

# Consulta, actualización y borrado
curl -s -u "$AUTH" http://localhost:8081/api/v1/diagrams/$DIAGRAM_ID
curl -s -u "$AUTH" -X DELETE -i http://localhost:8081/api/v1/diagrams/$DIAGRAM_ID

# Preparación de exportación (antes de borrarlo)
curl -s -u "$AUTH" -X POST http://localhost:8081/api/v1/diagrams/$DIAGRAM_ID/export \
  -H 'Content-Type: application/json' \
  -d '{"format":"PNG"}'
```

## Limitación actual

`POST /api/v1/diagrams/{id}/export` **prepara** la exportación: valida la propiedad, devuelve el
documento canónico, el formato solicitado y un nombre de archivo sugerido. El SVG vectorial sí se
genera en servidor mediante `GET /api/v1/diagrams/{id}/export/svg`. **PNG y PDF en servidor no
están implementados**; el PNG del frontend es una captura del canvas montado.

El límite de peticiones de los endpoints públicos es en memoria y por instancia JVM: no se
comparte entre réplicas y `X-Forwarded-For` solo es fiable si un proxy de confianza lo sobrescribe.
Mover el contador a un almacén compartido queda registrado como DT-15 en
`docs/DEUDA_TECNICA_Y_PLAN.md`.

La imagen del frontend, el perfil `prod` de Compose, el despliegue TLS, el backup/restore y la
checklist de release están documentados en `docs/DESPLIEGUE.md`, `docs/RUNBOOK_DATOS.md` y
`docs/CHECKLIST_RELEASE.md`. La primera sesión de usuario está en `docs/ONBOARDING.md`. Ninguno de
esos procedimientos se ha ejecutado en un entorno productivo: beta y productivo siguen sin
declararse.
