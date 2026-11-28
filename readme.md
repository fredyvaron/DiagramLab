# DiagramLab

Plataforma web para crear diagramas de arquitectura de software, UML, mapas conceptuales, procesos,
bases de datos e **infraestructura cloud multi-proveedor**.

El editor existente se conserva intacto: la infraestructura cloud, el modelado UML 2.x y el ERD
relacional se incorporan como motores nuevos (`CLOUD_INFRASTRUCTURE`, `UML_CLASS` extendido y
`DATABASE_ERD`) conviviendo con los motores heredados.

## Ficha del proyecto

**DiagramLab – API REST y editor web con Java/Spring Boot | Personal | 2026**

API REST con Spring Boot 4.2, JPA/Hibernate, PostgreSQL (JSONB) y Maven, con seguridad, roles y
WebSocket/STOMP; frontend React/TypeScript con `@xyflow/react` para arquitectura, UML, ERD e
infraestructura cloud. Pruebas con JUnit (151), Vitest (180) y Playwright (6 E2E), sondas de carga
con k6 y evidencia visible en la app; CI verde en GitHub Actions y containerización con Docker
Compose. Repositorio: https://github.com/fredyvaron/DiagramLab

## Stack

- **Frontend**: React 18, TypeScript estricto, Vite 7.3.8, React Router 7.18.6, `@xyflow/react` 12,
  Zustand 4, Tailwind CSS + shadcn/ui, Vitest 5.1.1 y Playwright 1.65.1.
- **Backend**: Java 21, Spring Boot 4.2, PostgreSQL 16 con `JSONB`, Flyway, Springdoc OpenAPI,
  Security con sesión HTTP (cookie HttpOnly + CSRF), HTTP Basic como compatibilidad y BCrypt.
- **Comunicación**: REST/JSON y STOMP sobre WebSocket para presencia, cursores y cambios. El documento completo del diagrama se guarda en `content JSONB`.

## Estructura

```text
Diagramas/
├── backend/                         # API REST, DTOs, seguridad, Flyway y pruebas
├── frontend/
│   ├── public/assets/icons/         # SVG locales: aws/, google-cloud/, generic/
│   └── src/
│       ├── components/auth/         # Diálogo de inicio de sesión y registro
│       ├── components/diagram/      # Canvas, acordeón, paletas, paneles, nodos y aristas
│       ├── features/diagram/        # Catálogos, factory, serialización y validación
│       │   ├── cloud/               # Catálogo cloud, esquemas, iconos, HA y reglas
│       │   ├── uml/                 # Modelo UML 2.x, formato, relaciones y validación
│       │   └── database/            # Modelo ERD, motores, layout, DDL y validación
│       ├── lib/api/                 # Cliente HTTP tipado, auth, proyectos y diagramas
│       ├── pages/                   # Dashboard, diagramas, plantillas y editor
│       ├── store/diagramStore.ts    # Estado, historial undo/redo, API y caché local
│       └── store/authStore.ts       # Sesión por cookie + CSRF (solo el email en sessionStorage)
├── docs/
└── AGENTS.md
```

## Puesta en marcha

### Prerrequisitos

| Herramienta | Versión usada en CI | Notas |
|---|---|---|
| Node.js | 22 | npm incluido. Verificado localmente con v22.23.4; Node 22 es la base soportada. |
| JDK | 21 | `JAVA_HOME` debe apuntar a JDK 21. |
| Maven | 3.9+ (o `mvn` del sistema) | No hay `mvnw`; usa el Maven instalado. |
| Docker + Compose v2 | — | Necesario para PostgreSQL, el build de la API y los tests de integración. |
| `curl` y `jq` | — | Solo para los ejemplos de verificación; `jq` se puede sustituir. |

Puertos: **5173** frontend (dev), **4173** preview, **8081** API, **55432** PostgreSQL en el host.

### Opción A — Desarrollo local recomendado (API con `mvn`)

```bash
# Terminal 1: base de datos
cd backend
docker compose up -d postgres
docker compose ps                 # el healthcheck debe pasar a "healthy"

# Terminal 2: API
cd backend
cp .env.example .env              # opcional: los valores por defecto ya funcionan
set -a; source .env; set +a       # bash/zsh: Maven NO lee .env automáticamente
mvn -B spring-boot:run -Dspring-boot.run.profiles=dev

# Terminal 3: frontend
cd frontend
npm ci
npm run dev                       # http://localhost:5173
```

En PowerShell/cmd exporta las variables manualmente o pásalas como
`-Dspring-boot.run.arguments=--DIAGRAMLAB_DB_URL=...`. Vite proxya `/api` y `/ws` a
`http://localhost:8081`, así que no hace falta configurar el frontend.

### Opción B — Todo con Docker (PostgreSQL + API; web opcional)

```bash
cd backend
cp .env.example .env
docker compose up -d --build      # postgres + api (perfil por defecto)

cd ../frontend
npm ci
npm run dev                       # el frontend sigue ejecutándose fuera de Docker
```

Por defecto Compose arranca `postgres` y `api`. El servicio `web` (imagen del frontend con nginx)
se añade solo con `docker compose --profile prod up -d --build`: publica 80/443, monta los
certificados TLS desde el host, proxya `/api` y `/ws` y tiene healthcheck propio; PostgreSQL y la
API también los tienen. La configuración previa (DNS, certificados, secretos y perfil `prod` de
Spring) está en `docs/DESPLIEGUE.md`; el plan para Compute Engine está en `docs/DESPLIEGUE_GCP.md`.
La API del contenedor usa `jdbc:postgresql://postgres:5432/diagramlab` (no el puerto del host).
Las imágenes `backend-api` y `backend-web` se construyeron localmente, pero el stack `prod` con
nginx/TLS **no se ha desplegado**: esto no es un despliegue verificado.

### Opción C — Solo frontend (modo local-first)

```bash
cd frontend
npm ci
npm run dev
```

Sin API se pueden crear y editar diagramas; se guardan en `localStorage`. La autenticación en
modo sin conexión conserva solo el correo. No estarán disponibles la colaboración, el historial,
los enlaces compartidos ni el SVG generado en servidor.

### Variables de entorno reales

| Variable | Default | Quién la lee | Nota |
|---|---|---|---|
| `DIAGRAMLAB_DB_URL` | `jdbc:postgresql://localhost:55432/diagramlab` | Spring (obligatoria en `prod`) | Compose la sobrescribe con el host `postgres:5432`. |
| `DIAGRAMLAB_DB_USER` / `DIAGRAMLAB_DB_PASSWORD` | `diagramlab` / `diagramlab` | Spring + Compose | Cambiar en cualquier entorno compartido. |
| `DIAGRAMLAB_DB_NAME` | `diagramlab` | Compose | Nombre de la BD y del usuario de PostgreSQL. |
| `DIAGRAMLAB_DB_PORT` | `55432` | **Solo Compose** | Cambia el mapeo host; **no** cambia `DIAGRAMLAB_DB_URL`. |
| `SERVER_PORT` | `8081` | Spring + Compose | Dentro del contenedor se fija a 8081. |
| `SPRING_PROFILES_ACTIVE` | `dev` | Spring + Compose | Perfil activo; `prod` exige DB/CORS por entorno y fuerza la cookie `Secure`. |
| `DIAGRAMLAB_CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Spring | Origen exacto, con esquema y puerto. Métodos permitidos: `GET`, `POST`, `PUT`, `PATCH`, `DELETE` y `OPTIONS`. |
| `DIAGRAMLAB_SHARE_BASE_URL` | `http://localhost:5173` | Spring | Base pública para construir `<base>/editor/{id}#share={token}`. Obligatoria en `prod`. |
| `DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS` | `7` | Spring | Caducidad de los enlaces creados sin `expiresAt`. |
| `DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS` | `60` | Spring | Peticiones por IP y ventana en `/api/v1/shared/**`; al excederse responde `429`. |
| `DIAGRAMLAB_SHARE_RATE_LIMIT_WINDOW_SECONDS` | `60` | Spring | Ventana deslizante del límite anterior, en segundos. |
| `DIAGRAMLAB_SESSION_SECURE` | `false` | Spring | `application-prod.yml` lo fuerza a `true`: exige HTTPS. |
| `DIAGRAMLAB_SESSION_COOKIE_NAME` | `JSESSIONID` | Spring | Nombre de la cookie HttpOnly. |
| `DIAGRAMLAB_SESSION_SAME_SITE` | `Strict` | Spring | También se aplica a la cookie CSRF. |
| `VITE_API_BASE_URL` | `/api/v1` | Vite (en `dev` o al compilar) | Solo para APIs remotas. `npm run preview` **no** proxya `/api` ni `/ws`: compila con `VITE_API_BASE_URL=http://localhost:8081/api/v1` y añade el origen 4173 al CORS. |
| `DIAGRAMLAB_HTTP_PORT` | `80` | Compose (servicio `web`, perfil `prod`) | Puerto HTTP publicado; nginx redirige a HTTPS. |
| `DIAGRAMLAB_HTTPS_PORT` | `443` | Compose (servicio `web`, perfil `prod`) | Puerto HTTPS publicado. |
| `DIAGRAMLAB_TLS_CERT_PATH` | `./certs/fullchain.pem` | Compose → nginx | Certificado montado desde el host en solo lectura; las rutas relativas se resuelven desde `backend/`. |
| `DIAGRAMLAB_TLS_KEY_PATH` | `./certs/privkey.pem` | Compose → nginx | Clave privada montada desde el host; no versionar certificados. |

El fichero `backend/.env.example` documenta estas variables. `.env` está en `.gitignore`; no
subas credenciales reales.

### Verificación rápida

```bash
curl -fsS http://localhost:8081/actuator/health
# Swagger UI: http://localhost:8081/swagger-ui.html
# OpenAPI:    http://localhost:8081/v3/api-docs

# Registro (una vez) y login por sesión
curl -i -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"name":"Dev","email":"dev@diagramlab.local","password":"Dev12345!"}' \
  http://localhost:8081/api/v1/users
curl -i -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"dev@diagramlab.local","password":"Dev12345!"}' \
  http://localhost:8081/api/v1/auth/login
curl -fsS -b cookies.txt http://localhost:8081/api/v1/auth/me

# Escritura con CSRF
CSRF=$(curl -fsS -b cookies.txt -c cookies.txt http://localhost:8081/api/v1/auth/csrf | jq -r '.token')
curl -i -b cookies.txt -H "X-XSRF-TOKEN: $CSRF" -H 'Content-Type: application/json' \
  -d '{"name":"Proyecto dev"}' http://localhost:8081/api/v1/projects

# Compatibilidad: Basic Auth sigue funcionando
curl -fsS -u dev@diagramlab.local:'Dev12345!' http://localhost:8081/api/v1/projects

# Enlace compartido: crearlo con POST /api/v1/diagrams/{id}/shares y copiar la URL devuelta
# Formato: http://localhost:5173/editor/<id>#share=<token> (el token viaja en el fragmento)
# curl -fsS http://localhost:8081/api/v1/shared/<token>/role   # {"role":"VIEWER|COMMENTER|EDITOR"}
```

Para comprobar el WebSocket, abre el editor con un UUID remoto y revisa en DevTools que la
conexión a `/ws` se establece (el proxy de Vite la reenvía a 8081).

### Tests y builds

```bash
cd frontend
npm ci
npm run test          # 180/180 pruebas
npm run typecheck     # sin errores
npm run build         # OK
npm run test:e2e      # 6/6 en Chromium; exige API arrancada y `npx playwright install chromium`

cd ../backend
mvn -B test           # 151 pruebas: 0 fallos, 0 errores, 0 omitidas (Docker disponible)

# Pruebas de carga y estrés (k6 + Node 22): docs/PRUEBAS_CARGA.md
k6 run load-tests/rate-limit.js
node load-tests/websocket-stomp-check.js
```

Estado verificado con Node 22 (v22.23.4), Vite 7.3.8, Vitest 5.1.1, React Router 7.18.6 y
Playwright 1.65.1: `npm audit --audit-level=high` devuelve **0 vulnerabilidades**, typecheck OK,
180/180 pruebas, build de producción OK y **E2E 6/6 en navegador real** (17.9 s). Backend: 151
pruebas con Testcontainers/PostgreSQL 16, sin omitidas. Las imágenes `backend-api` y
`backend-web` se construyeron con `docker compose --profile prod build api web`. Las sondas de
carga, rate limit y STOMP tienen instrucciones y resultados en `docs/PRUEBAS_CARGA.md`. En CI
(Node 22 + JDK 21) el job `backend` **falla si queda alguna prueba omitida**; los cuatro jobs del
commit candidato pasaron en GitHub Actions (run `46176837788`).

### Perfiles y limitaciones de arranque

- `dev`: `mvn -B spring-boot:run -Dspring-boot.run.profiles=dev` (cookies no seguras, logs DEBUG).
- `prod`: `application-prod.yml` exige DB/CORS por entorno y fuerza `Secure`; úsalo solo detrás de
  HTTPS. Los comandos por defecto de este readme no lo activan: el perfil `prod` de Compose se
  documenta en `docs/DESPLIEGUE.md` y **no se ejecutó localmente**.
- `test`: reservado para Testcontainers.
- `npm run preview` sirve en 4173, pero no incluye los proxies de desarrollo.
- Estado real de las funciones y deuda pendiente: ver **Estado actual y plan senior** y
  **Limitaciones conocidas** más abajo. Los enlaces compartidos están cableados, cubiertos por
  tests unitarios y validados con **6 tests E2E ejecutados**. No se declara beta cerrada ni
  producción.

## Estado actual y plan senior hacia producción

### Lectura honesta

La auditoría posterior al commit `6369690` encontró cinco defectos de integración que bloqueaban
el flujo principal. **P0 (DL-01…DL-05) y P1 (DL-06…DL-10) están cerrados a nivel de código y
tests**, y **P2 (DL-11…DL-14) está implementado y verificado con tests**: migración V3 con
`UNIQUE`, runbook de datos, perfil `prod` con nginx/TLS, CI de 4 jobs, métricas sin PII y botón
«Cargar ejemplo». Suites en verde: 180/180 frontend; **E2E 6/6 en Chromium**; 151 backend sin
omitidas; `npm audit --audit-level=high` -> 0 vulnerabilidades.

Lo que **sí** está verificado: URL SPA del share (ahora con `#share=`) y endpoint de rol, permisos
por token en REST y WebSocket, `expectedVersion` con conflicto `409`, snapshots remotos sin marcar
sucio, `PATCH` en CORS, guardado de invitados `EDITOR`, conversiones de cursores, enlace legacy,
conflicto de versión y export/auditoría en el E2E; caducidad por defecto; `429` con `Retry-After`
en `/shared/**` medido con k6; y `CONNECTED` STOMP verificado con Node 22. En P2 se añadieron la
deduplicación y restricción única de V3, los 14 tests del factory `demoDiagrams.ts` y la
sanitización de paths para métricas y logs.

La CI del candidato en GitHub Actions quedó **verde en los cuatro jobs** (`frontend`, `backend`,
`images` y `e2e`; run `46176837788`, commit `78eaeae`).

Lo que **todavía no** está verificado: el restore real del dump, el despliegue del stack `prod`
con TLS real, el scrape de `/actuator/prometheus`, la ejecución de estrés completa contra un host
público, el piloto con usuarios reales y las firmas de go/no-go. El paquete del piloto está preparado en `docs/PILOTO_BETA.md`,
`docs/INVITACION_BETA.md` y `docs/FEEDBACK_BETA.md`, pero **no iniciado**. Por tanto la beta queda
**condicionada a piloto y evidencia de despliegue**, y **no se declara producción**. La guía para
desplegar en Compute Engine está en `docs/DESPLIEGUE_GCP.md`.

Riesgos pendientes: DT-15 (rate limit en memoria por JVM y `X-Forwarded-For` dependiente de un
proxy de confianza), cookie CSRF exenta para Basic Auth, credenciales `diagramlab/diagramlab` por
defecto y ausencia de despliegue real y de evidencia de scrape. El detalle está en
`docs/DEUDA_TECNICA_Y_PLAN.md` y la puerta de salida en `docs/CHECKLIST_RELEASE.md`.

### Equipo y reglas de trabajo

| Rol | Foco | Regla |
|---|---|---|
| CEO / Producto | MVP, alcance, métricas, go/no-go | No aceptar “hecho” sin demo en navegador con dos sesiones. |
| Desarrollo | Contratos backend↔frontend, seguridad, datos | Un dueño por archivo; cada fix lleva test que fallaba antes. |
| UX | Flujos compartir/comentar/restaurar, accesibilidad | Ninguna acción sin respuesta visible ni estado de error. |
| QA | E2E, Testcontainers, regresión, seguridad | CI en rojo bloquea merge; nada de “omitido” como señal de éxito. |

La guía para una persona nueva está en `docs/ONBOARDING.md`. El plan del piloto con tres usuarios
reales está en `docs/PILOTO_BETA.md`, con la invitación y el consentimiento en
`docs/INVITACION_BETA.md` y el formulario y registro de incidencias en `docs/FEEDBACK_BETA.md`.

**Orden seguido:** terminar P0, después P1 y después el trabajo de operabilidad de P2. Aun con las
tres fases implementadas y el E2E ejecutado localmente, el lanzamiento sigue supeditado a CI sobre
el candidato, despliegue real, piloto y firmas. El código está publicado en
https://github.com/fredyvaron/DiagramLab, pero aún no hay despliegue público.

### P0 — Desbloquear el producto (5-7 días)

| ID | Tarea | Dueño | Estado |
|---|---|---|---|
| DL-01 | Reparar compartir de extremo a extremo: mapper devuelve URL SPA configurable por `diagramlab.share.base-url`; cliente usa la ruta pública correcta sin doble prefijo. En P1 la URL pasó a `/editor/{id}#share=...` y el query antiguo sigue siendo compatible. | Backend + Frontend | **Cerrado** en código, tests unitarios y E2E con los 3 roles. |
| DL-02 | Aplicar roles en STOMP: `VIEWER` solo lee; `COMMENTER` lee, presencia/cursor y comenta; `EDITOR` además envía updates. | Backend + QA | **Cerrado** en código (interceptor y 16 tests unitarios); `CONNECT` verificado con la sonda STOMP. |
| DL-03 | Aplicar snapshots remotos sin marcar sucio: `applyRemoteSnapshot`, comparación de huella, `expectedVersion` en `PUT` y restore con la versión real. | Frontend + Backend | **Cerrado** y cubierto por tests y E2E de conflicto. |
| DL-04 | CORS y CSRF reales: añadir `PATCH` a `CorsConfig`; mantener sesión/cookie y Basic Auth. | Backend + DevOps | **Cerrado** en código (`PATCH` y su test); el cliente pide `/auth/csrf` cuando falta la cookie. La matriz cross-origin con `curl` desde 4173 sigue pendiente en el host desplegado. |
| DL-05 | Corregir documentación y contratos: readmes y DTOs deben coincidir con el código. | Todos + CEO | **Cerrado**: este readme, `backend/README.md` y la documentación de P2 reflejan el estado real. |

**Salida de P0:** DL-01…DL-05 cerrados a nivel de código, tests y E2E local. La demo grabada de
compartir → comentar → editar → restaurar y la ejecución del E2E en CI siguen pendientes.

### P1 — Colaboración y UX creíbles (1-2 semanas)

| ID | Tarea | Dueño | Estado real |
|---|---|---|---|
| DL-06 | Cursores reales: conversión cliente↔flujo↔pantalla con el viewport, `sendCursor` conectado al movimiento del puntero, throttle y limpieza de cursores antiguos. | Frontend + UX | **Cerrado** con 9 tests de conversión y E2E local; falta la demo manual con dos usuarios. |
| DL-07 | UI por roles: canvas de solo lectura, paleta y panel de propiedades ocultos, acciones de edición deshabilitadas para invitados sin `EDITOR`. | UX + Frontend | **Cerrado** en código y verificado en el E2E de los 3 roles. |
| DL-08 | Estados: mensaje de enlace caducado, aviso de WebSocket desconectado y conflicto `409` del P0. | Frontend + UX | **Cerrado** con 9 tests de `shareLink` y E2E de conflicto. |
| DL-09 | Suite E2E (Playwright): login/registro, autosave, 3 roles, enlace legacy, conflicto de versión y export/auditoría. | QA | **6/6 ejecutados en Chromium**; job `e2e` en CI con Node 22 pendiente de ejecutar en GitHub Actions. |
| DL-10 | Hardening: token en `#share=`, `Referrer-Policy: no-referrer`, caducidad de 7 días por defecto y 60 req/60 s con `429` en `/shared/**`. | Backend + QA | **Cerrado con limitación (DT-15)**: el rate limit es en memoria por JVM y depende de un proxy de confianza para `X-Forwarded-For`; verificado con k6. |

**Salida real de P1:** código, tests unitarios y E2E locales completos y en verde. **Beta
condicionada**: hay que ejecutar la CI con Docker/Chromium y completar el piloto con 2-3 usuarios
reales. El detalle está en `docs/DEUDA_TECNICA_Y_PLAN.md`.

### P2 — Operabilidad y negocio (2-3 semanas)

| ID | Tarea | Dueño | Estado real |
|---|---|---|---|
| DL-11 | Datos: `UNIQUE (diagram_id, version_number)`, runbook de Flyway para BD antigua/vacía, backup y restore. | Backend + DevOps | **Implementado y verificado con tests**: migración `V3__unique_diagram_versions.sql` deduplica `(diagram_id, version_number)` antes de añadir la restricción única; `docs/RUNBOOK_DATOS.md` documenta backup/restore y Flyway. El restore real **sigue pendiente**. |
| DL-12 | Despliegue: perfil `prod` en Compose, imagen del frontend con nginx, healthchecks, TLS, secretos y smoke test. | DevOps | **Imágenes construidas**: `frontend/Dockerfile` + `frontend/nginx.conf` (SPA, proxy `/api` y `/ws`, TLS montado desde el host, logs sin query strings ni tokens) y perfil `prod` en `backend/docker-compose.yml` con healthchecks; guías en `docs/DESPLIEGUE.md` y `docs/DESPLIEGUE_GCP.md`. El stack `prod` con HTTPS **no se ha desplegado**. |
| DL-13 | CI/CD: build de imágenes, `npm audit`, Testcontainers obligatorios, E2E y release checklist. | QA + DevOps | **Implementado y verificado localmente**: CI con 4 jobs (`frontend`, `backend`, `images`, `e2e`) en Node 22, `npm audit` en 0, backend 151/151, E2E 6/6, imágenes construidas y `docs/CHECKLIST_RELEASE.md`. Los jobs en GitHub Actions están pendientes. |
| DL-14 | Observabilidad y producto: métricas de uso sin PII, logging estructurado, onboarding, datos de demo y definición de MVP/precio. | CEO + UX + Desarrollo | **Implementado en código y verificado con tests**: Micrometer Prometheus, `/actuator/prometheus` autenticado, tag `application: diagramlab`, `RequestObservationFilter` con `X-Request-ID`, métricas `diagramlab.http.requests` y `diagramlab.http.duration` con paths sanitizados sin PII; botón «Cargar ejemplo» con lienzo vacío y permiso de edición, factory `demoDiagrams.ts` con 14 tests; guía en `docs/ONBOARDING.md`. Recomendación de go/no-go pendiente y scrape real no verificado. |

**Salida real de P2:** implementación completa, verificada con tests, E2E y smoke de carga;
**aún no es release candidato**. Faltan despliegue real con TLS, restore probado, piloto
(`docs/PILOTO_BETA.md`, preparado pero no iniciado) y firmas de go/no-go. Producción no declarada.

### Definición de “productivo”

- Cero bloqueadores P0; share y colaboración verificados en navegador, no solo con tests unitarios.
- Despliegue reproducible desde clone limpio con `docker compose --profile prod up -d --build` y
  healthchecks verdes, sin editar código.
- CI verde con Node 22, JDK 21, Docker y E2E; las integraciones **se ejecutan**, no se omiten.
- Contraseñas nunca persistidas en el cliente; roles del share aplicados tanto en REST como en WS.
- CORS/CSRF válidos sin proxy, backup restaurable y runbook de migraciones.
- Prometheus con scrape verificado y go/no-go firmado por QA, Desarrollo, DevOps y CEO con métricas
  de adopción y criterios de rollback; evidencia en `docs/CHECKLIST_RELEASE.md`.

## Motores de diagrama

| Tipo en UI | Motor | Estado |
| --- | --- | --- |
| Arquitectura | `SOFTWARE_ARCHITECTURE` | Existente |
| UML de clases | `UML_CLASS` | Extendido a UML 2.x |
| Mapa conceptual | `MIND_MAP` | Existente |
| Procesos | `GENERIC` | Existente |
| Base de datos | `DATABASE_ERD` | Nuevo |
| Infraestructura cloud | `CLOUD_INFRASTRUCTURE` | Nuevo |

Los proyectos heredados de tipo `database` guardados como `GENERIC` se abren con su motor antiguo;
los nuevos usan `DATABASE_ERD`. El documento no mezcla modelos: los nodos UML guardan `data.uml`,
los nodos ERD guardan `data.erd` y las aristas usan `edge.data.uml` o `edge.data.erd`.

## Infraestructura cloud

### Catálogo tipado

- IDs estables con formato `proveedor.categoría.servicio`, por ejemplo
  `aws.compute.ec2-instance` o `gcp.compute.managed-instance-group`.
- Proveedores: `AWS`, `GOOGLE_CLOUD`, `AZURE` y `GENERIC_INFRASTRUCTURE`.
- 10 categorías: cómputo, redes, balanceo, almacenamiento, bases de datos, integración,
  seguridad, monitorización, límites y lógica.
- Cada definición incluye nombre, descripción, categoría, `nodeType`, capacidades, etiquetas,
  ruta de icono, esquema de propiedades y valores por defecto.
- Búsqueda insensible a mayúsculas y acentos, filtros por proveedor/categoría, favoritos y
  recientes guardados en `localStorage`.
- Inserción por drag al lienzo (`application/diagramlab-cloud-service`) o doble clic.
- Panel de detalle con las propiedades que acepta cada servicio antes de insertarlo.

### Iconos

- 41 SVG de AWS y 40 de Google Cloud descargados localmente desde las fuentes públicas indicadas
  en el historial del proyecto (`weibeld/aws-icons-svg`, `aws.amazon.com/architecture/icons`,
  `danielberto05/google-cloud-public-icons`, `cloud.google.com/icons`).
- 4 SVG neutrales para recursos genéricos; Azure usa el fallback neutral hasta que exista un catálogo propio.
- No se usan emojis ni iconos oficiales inventados. Si un servicio no tiene icono, se muestra un
  fallback neutral conservando su nombre.

### Nodos y propiedades

| `nodeType` | Uso |
| --- | --- |
| `cloudResource` | Recurso computable, red, dato o integración |
| `cloudBoundary` | Región, VPC/VNet, zona de disponibilidad, proyecto |
| `cloudGroup` | Agrupación lógica / administrativa |
| `cloudConnector` | Conectores y puntos de integración lógicos |

- Esquemas dinámicos en `propertySchemas.ts`: texto, número, selección, booleano, etiquetas y
  área de texto, con `required`, `min`, `max`, `options` y texto de ayuda.
- `parentId` modela la **jerarquía espacial** con posiciones relativas.
- `groupIds` modela la **pertenencia administrativa** sin forzar contenedores anidados.
- `collapsed` oculta y restaura descendientes espaciales y administrativos.
- Se persisten nombre, `provider`, `serviceId`, propiedades, `size`, posición, `parentId`,
  `hidden`, `style`, pertenencia a grupos, estado, resumen y número de instancias.

### Alta disponibilidad

Plantillas listas para cargar desde el editor (botones **HA AWS** y **HA GCP**) y desde la galería:

- **AWS**: región, VPC, ALB, Target Group, Auto Scaling Group, Health Check, tres zonas de
  disponibilidad y tres instancias EC2.
- **Google Cloud**: proyecto, región, red, Load Balancer, backend service, Health Check, MIG,
  Instance Template, tres zonas y tres VMs.
- **Genérico**: límite regional y dos servidores con conexión TCP.

Las instancias usan `groupIds` para pertenecer al ASG/MIG aunque estén en zonas distintas, y
relaciones `management` para representar la administración multi-zona.

### Relaciones

Turbo/HTTP/TCP/UDP/gRPC/AMQP/JDBC/WebSocket/Pub-Sub/Message Queue/Private Network/VPN/
Synchronization/Async Communication, más `management` y `logicalGroup` para HA y agrupación.

Cada arista guarda `relationCategory`, protocolo, puerto, dirección, estilo de trazo, color y
animación. La validación comprueba capacidades de los nodos, duplicados, endpoints de base de
datos y origen de relaciones administrativas. El error se muestra en el panel de propiedades.

## UML 2.x

El módulo `features/diagram/uml/` amplía el motor `UML_CLASS` sin reemplazar el editor anterior.

- Elementos: `class`, `interface`, `abstractClass`, `enum`, `enumeration` y `package`.
- Atributos con visibilidad (`+`, `-`, `#`, `~`), nombre, tipo, valor por defecto, `static` y
  `readOnly`.
- Operaciones con visibilidad, parámetros tipados, retorno, `static` y `abstract`.
- Panel con pestañas **General**, **Attributes**, **Methods**, **Relationships** y **Style**.
  Permite crear, editar, reordenar y eliminar atributos y operaciones sin editar texto en el canvas.
- Nodos con tres compartimentos, redimensionado, movimiento, colapso/expansión, auto-size, colores
  y visibilidad de compartimentos. Las interfaces muestran `<<interface>>`, las clases abstractas
  usan cursiva y las enumeraciones muestran sus constantes.
- Relaciones con marcadores SVG dinámicos: `association`, `aggregation` (diamante vacío),
  `composition` (diamante relleno), `inheritance` (triángulo vacío), `implementation` (discontinua
  con triángulo) y `dependency` (discontinua con flecha).
- Cada arista guarda multiplicidad inicial/final, nombre, roles, dirección, extremo agregante y
  estilo de línea. Se admiten `1`, `0..1`, `1..*`, `0..*`, `*`, `n` y `m..n`.
- Los documentos UML antiguos con `attributes`/`methods` en texto se migran en lectura mediante
  `getUmlModel`.

## ERD relacional

El módulo `features/diagram/database/` introduce el motor `DATABASE_ERD` y un componente
`TableNode` propio; **no reutiliza** el nodo de clase UML.

- Elementos: `Database`, `Schema`, `Table`, `View`, `Materialized View`, `Stored Procedure`,
  `Function`, `Trigger` e `Index`.
- Columnas con nombre, tipo, longitud, precisión, escala, PK, FK, nullable, unique, auto increment,
  valor por defecto y descripción.
- Panel para agregar/eliminar columnas, cambiar tipos, marcar PK/FK, crear índices y restricciones,
  y configurar relaciones.
- Relaciones: One to One, One to Many, Many to One, Many to Many, Identifying y Non-identifying,
  con simbología Crow’s Foot, opcionalidad, columnas origen/destino y foreign key.
- Motores: PostgreSQL, MySQL, SQL Server y Oracle. Los tipos de datos se adaptan al motor y se
  convierten al cambiarlo.
- Búsqueda de tablas, agrupación por schema con auto layout, alineación automática, exportación
  SVG/PNG, guardado/restauración JSON y generador inicial de DDL SQL por motor.
- Validación de columnas duplicadas, escala/precisión, índices y restricciones huérfanas, FK no
  marcadas y FK sin relación que las justifique.

## Integración frontend ↔ backend

- Cliente HTTP modular y tipado en `src/lib/api/`: `client.ts` (errores RFC 7807, cookie de sesión
  y CSRF), `auth.ts`, `projects.ts`, `diagrams.ts`, `collaboration.ts` y DTOs en `types.ts`.
- Autenticación: `POST /api/v1/auth/login` crea una sesión HTTP con cookie `HttpOnly` y
  `SameSite=Strict`; `GET /api/v1/auth/me` y `POST /api/v1/auth/logout` completan el ciclo.
  Las escrituras exigen `X-XSRF-TOKEN` (cookie legible `XSRF-TOKEN`). El frontend **no guarda
  contraseñas**: solo conserva el correo en `sessionStorage` para el modo sin conexión. HTTP Basic
  sigue disponible como compatibilidad para `curl` y clientes externos. El registro público usa
  `POST /api/v1/users`.
- Sin sesión, la aplicación funciona en modo local con `localStorage`. Con sesión, el dashboard
  carga proyectos reales, permite crear proyectos y diagramas dentro de un proyecto, y «Mis
  diagramas» lista los documentos guardados con `GET /api/v1/diagrams?projectId=...`.
- Un diagrama nuevo se crea con `createEmptyDiagramDocument`: `nodes: []`, `edges: []`, viewport
  `{x:0, y:0, zoom:1}`, `createdAt`, `updatedAt`, `savedAt`, `schemaVersion: 2`, id único y nombre.
  **No se cargan seeds, demos ni plantillas automáticamente**; las plantillas HA siguen siendo
  botones explícitos en el editor.
- El lienzo vacío muestra «Comienza a construir tu diagrama» y la instrucción de arrastrar un
  componente; el mensaje desaparece al agregar el primer nodo. El botón **Cargar ejemplo** aparece
  solo cuando el lienzo está vacío y hay permiso de edición (no con roles de share `VIEWER` o
  `COMMENTER`): usa el factory `demoDiagrams.ts`, produce un diagrama editable y deshacible y
  desaparece en cuanto el lienzo tiene nodos o conexiones.
- Errores del backend: `ApiError` expone `status`, `problem` y `fieldErrors`; el editor y los
  diálogos muestran el detalle o un mensaje de conexión, con opción de reintentar o iniciar sesión.

## Persistencia y autoguardado

`serializeDiagram` genera un envelope con `version: 1` por compatibilidad y `schemaVersion: 2`.
El snapshot conserva nodos, aristas, posiciones y viewport, incluido `edge.type` (`relation` o
`erdRelation`). `parseDiagram` acepta documentos antiguos sin `schemaVersion` y los marca como
versión `1`; los documentos ERD guardan `metadata.erdEngine` opcional. El backend valida el envelope
(como raíz o dentro de `snapshot`) antes de almacenarlo en `content JSONB`.

- `useAutoSave` aplica un debounce de 1200 ms: un arrastre no genera una petición por movimiento.
  Escribe la caché local de forma síncrona en `pagehide` y al desmontar para no perder cambios.
- Estados visibles: `Guardando...`, `Guardado en la API` / `Guardado localmente`,
  `Cambios sin guardar` y `Error al guardar`. El botón **Guardar** fuerza un guardado inmediato.
- Si falla la API, la caché local se conserva y el diagrama sigue marcado como modificado; el
  botón **Restaurar** recupera la versión de la API o de `localStorage`.

## Colaboración, versiones y permisos

> **Estado real (P0 y P1 cerrados, P2 implementado):** share, roles REST/WS, `expectedVersion`,
> snapshots remotos, cursores con viewport, UI por roles y endurecimiento del token están cableados,
> cubiertos por tests unitarios y validados con **6 tests E2E ejecutados**. P2 añade la restricción
> única de versiones, operabilidad y métricas; siguen pendientes el piloto con usuarios reales y el
> despliegue, por lo que no se declara beta cerrada ni producción.

- **Tiempo real**: canal STOMP sobre WebSocket en `/ws` con presencia, cursores y difusión de
  cambios (`/topic/diagram/{id}/{presence,cursor,update}`). El propietario puede todo; con token,
  `VIEWER` solo suscribe, `COMMENTER` puede presencia/cursor y `EDITOR` también enviar updates.
  El frontend no publica las acciones no permitidas. Los cursores se publican en coordenadas de
  flujo y `CursorOverlay` las transforma con el viewport actual; se ignoran cursores con más de
  15 s de antigüedad. Si se pierde la conexión aparece un aviso en el editor.
- **Modelo de coherencia**: cada diagrama tiene `@Version`; el cliente envía `expectedVersion` en
  el `PUT` y un conflicto devuelve `409` con instrucciones para recargar o restaurar. Los updates
  remotos se aplican con `applyRemoteSnapshot` sin marcar `isDirty`, por lo que no disparan un
  guardado. No es CRDT: se difunde el documento completo con última versión ganadora.
- **Historial**: cada actualización guarda un snapshot en `diagram_versions` (máximo 20 por
  diagrama). El diálogo **Versiones** lista y restaura; `initialize` compara también la versión,
  así que restaurar vuelve a aplicar el documento en el editor.
- **Comentarios** por diagrama con autor, resolución y borrado; panel **Comentarios** en el editor.
  Los invitados usan los endpoints públicos por token; resolver y borrar siguen exigiendo sesión de
  propietario. `PATCH .../resolve` está permitido en CORS fuera del proxy de Vite.
- **Enlaces compartidos**: el backend genera `<base>/editor/{id}#share={token}` configurable con
  `DIAGRAMLAB_SHARE_BASE_URL`; los enlaces antiguos con `?share={token}` siguen funcionando.
  `GET /api/v1/shared/{token}/role` devuelve el rol y el editor adapta la interfaz: los invitados
  sin `EDITOR` tienen el canvas de solo lectura y no ven paleta ni panel de propiedades. Un invitado
  `EDITOR` guarda vía `PUT /api/v1/shared/{token}/diagram`. Las respuestas públicas llevan
  `Cache-Control: no-store` y la API envía `Referrer-Policy: no-referrer`. Los enlaces creados sin
  `expiresAt` caducan a los 7 días (`DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS`) y
  `/api/v1/shared/**` limita a 60 peticiones por IP y minuto con `429` + `Retry-After`.
- Errores uniformes: los 401/403 del filtro de seguridad también son `ProblemDetail` RFC 7807.

## Artefactos ejecutables y auditoría

- **Terraform**: `generateCloudTerraform` convierte el modelo cloud validado en HCL determinista
  (AWS y GCP): `terraform`/`provider`/`variable`, recursos VPC, subred, instancia, grupo de
  seguridad, balanceador, target group, ASG/MIG, base de datos y almacenamiento, con referencias
  por jerarquía y `depends_on`. Los servicios no mapeados se documentan como comentario, nunca
  como HCL inválido. Se ofrece como formato `.tf` en el diálogo de exportación del editor cloud.
- **Auditoría de arquitectura**: `reviewArchitecture` aplica 10 reglas deterministas (HA de bases
  de datos, exposición pública, instancia sin balanceador, balanceador sin health check, storage
  sin cifrar, región ausente, FK ERD, columnas sin tipo, clases UML vacías y nodos huérfanos) y
  produce un informe Markdown descargable desde el botón **Auditoría**.

## Exportar e importar

- Un único botón **Exportar** abre un diálogo con `PNG`, `SVG` y `JSON` y nombre de archivo
  configurable (`toSafeFileName`). PNG y SVG capturan el lienzo real de React Flow con
  `html-to-image`, por lo que conservan formas circulares, colores, iconos, aristas, etiquetas y
  marcadores. Se reencuadra todo el diagrama (no solo el viewport actual) con un margen de 48 px;
  el PNG se rasteriza a 2x. El JSON es el documento original.
- El diálogo permite elegir fondo: **Transparente**, **Blanco** o **Claro** (color del lienzo).
  SVG empieza en transparente para que no aparezca un rectángulo gris que no estaba en el
  diagrama; PNG empieza en claro para conservar la apariencia habitual.
- Justo antes de capturar se limpia la selección y se excluyen los puntos de conexión, de modo
  que ni los anillos del editor ni los handles aparecen en el archivo. La selección se restaura
  después sin crear entradas en el historial ni marcar el diagrama como modificado.
- Las descargas adjuntan el enlace al documento y liberan la URL del objeto después de un tick,
  lo que evita descargas canceladas en algunos navegadores.
- La importación usa `parseDiagramForImport` en modo estricto: valida envelope, ids únicos, tipos,
  posiciones finitas, extremos de conexiones existentes y viewport, y conserva posiciones y
  dimensiones. Cualquier error se muestra en el editor sin reemplazar el diagrama actual.
- El backend ofrece además `GET /api/v1/diagrams/{id}/export/svg?background=transparent|white`:
  SVG vectorial generado en servidor a partir del JSONB, sin necesidad de abrir el editor.
- En motores cloud, el mismo diálogo ofrece `Terraform (.tf)`; en todos los motores ofrece
  `Auditoría (.md)` con vista previa antes de descargar.

## Paleta de acordeones

`AccordionPalette` es el único componente visual de acordeón y se reutiliza en arquitectura, UML,
mapas conceptuales, procesos, ERD y en los cuatro proveedores cloud (AWS, GCP, Azure y genérico).

- Expansión múltiple e independiente con `Set<string>`; todas las categorías empiezan contraídas.
- Chevron `ChevronRight` / `ChevronDown`, hover, separador entre categorías, transición suave y
  cuadrícula de elementos.
- La búsqueda por nombre, servicio, proveedor o categoría expande temporalmente las categorías
  coincidentes y restaura la selección anterior al limpiar el filtro.
- Al insertar con clic o doble clic, `findFreeCenterPosition` desplaza cada nodo en espiral para
  que no se apilen todos en el centro del lienzo.
- Se conservan drag and drop, favoritos, recientes, panel de detalle, filtro por categoría y
  relaciones.

## UX y DevOps

- Modo oscuro con preferencia `light`/`dark`/`system`, atajos `⌘/Ctrl+Z`, `+Shift+Z`, `+Y`, `+S`
  y `+K`, paleta de comandos real, skeletons y preferencias persistidas.
- `focusNode` centra la cámara; los paneles secundarios (Ajustes, Soporte, Planes) tienen acciones
  reales en lugar de marcadores de posición.
- `backend/Dockerfile` multi-stage y `backend/docker-compose.yml` con PostgreSQL 16 + API por
  defecto. El perfil `prod` de Compose añade el servicio `web` con imagen nginx
  (`frontend/Dockerfile` + `frontend/nginx.conf`): sirve la SPA, proxya `/api` y `/ws`, monta el TLS
  desde el host y escribe logs sin query strings ni tokens. Hay healthchecks para PostgreSQL, API y
  web. Procedimiento y secretos en `docs/DESPLIEGUE.md`; las imágenes se construyeron localmente,
  pero el stack `prod` con nginx/TLS no se ha desplegado. La guía para GCP está en
  `docs/DESPLIEGUE_GCP.md`.
- `.github/workflows/ci.yml` tiene 4 jobs: `frontend` (Node 22, `npm audit`, tests, typecheck y
  build), `backend` (JDK 21, `mvn -B test` y fallo si hay pruebas omitidas), `images` (build de
  imágenes `api` y `web`) y `e2e` (Playwright/Chromium contra Compose). La checklist de release, con
  las firmas de go/no-go aún pendientes, está en `docs/CHECKLIST_RELEASE.md`; las verificaciones
  locales están verdes, pero los jobs en GitHub Actions no se han ejecutado sobre un candidato.
- Observabilidad: Micrometer Prometheus con `/actuator/prometheus` autenticado, tag
  `application: diagramlab`, `RequestObservationFilter` con `X-Request-ID`, métricas
  `diagramlab.http.requests` y `diagramlab.http.duration` y paths sanitizados sin PII.
- Las rutas se cargan con `React.lazy` y el bundle se divide por proveedor
  (`react`, `canvas`, `ui`, `realtime`).

## Verificación

Estado verificado el 2026-11-28 sobre los cambios locales (sin despliegue en GCP):

```text
node -v                        -> v22.23.4
npm audit --audit-level=high   -> 0 vulnerabilidades
npm run test                   -> 180/180 pruebas frontend OK
npm run typecheck              -> sin errores
npm run build                  -> build de producción OK
npm run test:e2e               -> 6/6 en Chromium (17.9 s)
mvn -B test                    -> 151 pruebas backend: 0 fallos, 0 errores, 0 omitidas
docker compose ... build api web -> backend-api:latest y backend-web:latest OK
curl /actuator/health          -> {"groups":["liveness","readiness"],"status":"UP"}
k6 v2.4.0                      -> smoke REST 160/160 checks, p(95)=135.7 ms
k6 diagramlab-load.js          -> estrés 50 VUs: 31690/31690 checks, p(95)=478.71 ms
k6 rate-limit.js               -> 60 respuestas 200, 5 `429` con `Retry-After`
node websocket-stomp-check.js  -> STOMP CONNECTED
```

Las versiones base son Node 22, Vite 7.3.8, Vitest 5.1.1, React Router 7.18.6 y Playwright 1.65.1.
Con Docker disponible, las integraciones con Testcontainers se ejecutaron sin omitidas: **omitida
no significa superada**, y el job `backend` de CI falla si aparece alguna. La suite E2E sí corrió
localmente con API arrancada: share, tres roles, enlace legacy, conflicto de versión y exportación
tienen evidencia en navegador. Los comandos y resultados de carga están en `docs/PRUEBAS_CARGA.md`;
la salida completa y la interpretación de la prueba de estrés de 50 VUs están en
`docs/EVIDENCIA_PRUEBA_ESTRES.md`.

Tampoco se han ejecutado: el stack `prod` con TLS real, el restore del dump de
`docs/RUNBOOK_DATOS.md`, el scrape de `/actuator/prometheus` autenticado ni la ejecución de estrés
completa contra un host público. No se declara beta cerrada ni producción: faltan piloto y firmas de
go/no-go. Los jobs de CI sobre el candidato sí pasaron (run `46176837788`). El código está en GitHub; el despliegue en GCP
sigue pendiente porque aún no hay proyecto, facturación, IP ni dominio configurados.

## Limitaciones conocidas

**Pendiente para beta/productivo (P0 y P1 cerrados, P2 implementado):**

- La suite E2E (DL-09) **está ejecutada: 6/6** y cubre compartir, tres roles, autosave, enlace
  legacy, conflicto y exportación. La ejecución en CI quedó verde; sigue pendiente la matriz
  cross-origin con `curl` contra el host desplegado. Las integraciones con Testcontainers se
  ejecutaron sin omitidas (151/151); en CI se exige lo mismo.
- **DT-15 (abierta)**: el rate limit de `/shared/**` es en memoria por JVM y `X-Forwarded-For` solo
  es fiable si lo sobrescribe un proxy de confianza; no está compartido entre réplicas. La sonda k6
  verificó el comportamiento local (60/60 + `429`). La configuración de producción y el cambio
  propuesto (no aplicado) están en `docs/RATE_LIMIT_PRODUCCION.md`.
- `docs/RUNBOOK_DATOS.md` documenta backup, restore y Flyway (V3 con deduplicación y
  `UNIQUE`), pero el restore real sigue pendiente.
- El perfil `prod` de Compose y el contenedor nginx están implementados; las imágenes se
  construyeron localmente, pero el stack con TLS real no se ha desplegado. Guías:
  `docs/DESPLIEGUE.md` y `docs/DESPLIEGUE_GCP.md`.
- `/actuator/prometheus` está autenticado y las métricas no incluyen PII; el scrape real no se
  verificó.
- La prueba de estrés completa (50 VUs) **sí se ejecutó en local**: 31690/31690 checks y
  p(95)=478.71 ms. Sigue sin ejecutarse contra un entorno público; la salida y su interpretación
  están en `docs/EVIDENCIA_PRUEBA_ESTRES.md` y el procedimiento en `docs/PRUEBAS_CARGA.md`.
- Sin pilotos con usuarios reales y sin go/no-go firmado por QA, Desarrollo, DevOps y CEO según
  `docs/CHECKLIST_RELEASE.md`. El paquete documental del piloto (`docs/PILOTO_BETA.md`,
  `docs/INVITACION_BETA.md` y `docs/FEEDBACK_BETA.md`) está preparado, pero no hay URL, testers,
  invitaciones ni sesiones realizadas. El repositorio público está disponible en
  https://github.com/fredyvaron/DiagramLab; la URL de la beta sigue sin crearse.

**Otras limitaciones:**

- Azure tiene proveedor, categorías y modelo de persistencia preparados, pero **no** incluye un
  catálogo oficial completo ni iconos propios.
- El endpoint `POST /export` sigue **preparando** la exportación (documento canónico + nombre
  sugerido). El SVG en servidor ya está implementado; **PNG y PDF en servidor no**. El PNG del
  frontend sigue siendo una captura del canvas montado y depende de que el navegador rasterice
  `foreignObject` (Safari puede limitarse).
- La sincronización en tiempo real difunde documentos completos con control de versión: **no es
  CRDT** y no resuelve ediciones concurrentes carácter a carácter.
- El generador Terraform cubre los servicios principales de AWS/GCP; no valida semántica completa
  del provider (por ejemplo, todos los atributos admitidos por cada recurso) ni genera IaC de Azure.
- El generador DDL es una primera versión: produce `CREATE TABLE` y `ALTER TABLE ... ADD CONSTRAINT`
  por motor, pero no modela aún todos los cambios de esquema, secuencias avanzadas ni migraciones.
- La validación cloud es estructural y semántica básica; no simula despliegues reales ni comprueba
  cotas, IAM o compatibilidad exacta entre versiones de servicios.
- **No hay asistente de IA** ni estimación de costes; la auditoría es determinista y no usa modelos.
- `npm audit --audit-level=high` devuelve 0 vulnerabilidades con Node 22 y las dependencias
  actualizadas (Vite 7.3.8, Vitest 5.1.1, React Router 7.18.6 y Playwright 1.65.1).
- Conviene revisar las licencias de los SVG de terceros antes de una redistribución comercial.
