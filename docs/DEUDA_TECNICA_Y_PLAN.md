# Deuda técnica y plan hacia beta / productivo

> **Estado del documento:** actualizado tras ejecutar P2 (DL-11…DL-14) sobre `bed84c0`.
> **Fuente de verdad:** este fichero, `readme.md` (sección “Estado actual y plan senior”) y
> `backend/README.md`. Si cambia el código, se actualizan los tres.
> **Regla:** no marcar nada como “hecho” sin test o ejecución que lo demuestre. “Omitido” no es
> “superado”, y “test escrito” no es “test ejecutado”.

---

## 1. Panorama

| Hito | Estado | Evidencia actual | Siguiente acción |
|---|---|---|---|
| P0 — desbloqueo del flujo principal | **Cerrado** | Share SPA + roles REST/WS + `expectedVersion` + `applyRemoteSnapshot` + `PATCH` en CORS. Registrado en la sección 8. | Ninguna. |
| P1 — colaboración y seguridad creíbles | **Cerrado** | Cursores con viewport, canvas de solo lectura por rol, mensajes de share/WS, URL con fragmento, `Referrer-Policy`, caducidad y rate limit. Verificación final tras P2: frontend 171/171 + build; backend 150 pruebas (138 ejecutadas + 12 omitidas); 6 tests E2E descubiertos. | Ninguna a nivel de código; sigue pendiente la evidencia en navegador de la sección 5. |
| P2 — operabilidad | **Implementado y verificado con tests; no declarado listo para productivo** | V3 con `UNIQUE`, runbook de datos, imagen nginx + perfil `prod`, healthchecks, CI con 4 jobs y `npm audit` en 0, métricas sin PII, demo y onboarding. | Ejecutar despliegue real, E2E y restore; obtener firmas de go/no-go. |
| Beta cerrada | **Condicionada, no declarada** | Código y tests unitarios en verde; los 6 tests E2E **no se ejecutaron localmente** (sin Docker ni navegadores) y no hay usuarios reales probando. | Ejecutar `npm run test:e2e` en CI y completar el piloto con 2–3 usuarios reales. |
| Productivo | **No alcanzado** | Sin despliegue productivo, sin restore probado, sin scrape real de Prometheus y sin go/no-go firmado. | Completar la checklist de la sección 6. |

---

## 2. Deuda técnica

| ID | Área | Deuda técnica | Impacto en beta/productivo | Severidad | Estado | Próxima acción / evidencia |
|---|---|---|---|---|---|---|
| DT-01 | Seguridad | Token de share en query string (`?share=...`). | Aparece en historial, logs y `Referer`. | Alta | **Cerrada** | DL-10: el mapper genera `#share=...`; `readShareToken` prioriza el fragmento y mantiene `?share=` solo como compatibilidad. `DiagramShareMapperTest`, `shareLink.test.ts`. |
| DT-02 | Seguridad | `/api/v1/shared/**` sin limitación de intentos. | Fuerza bruta de tokens y abuso de endpoints públicos. | Alta | **Cerrada con limitación** | DL-10: 60 peticiones/60 s por IP, `429` RFC 7807 con `Retry-After`. `SharedRateLimitFilterTest`. Véase DT-15. |
| DT-03 | Seguridad | Sin `Referrer-Policy: no-referrer` global. | Fuga de URLs compartidas a terceros. | Alta | **Cerrada** | DL-10: `ReferrerPolicy.NO_REFERRER` en `SecurityConfig`. |
| DT-04 | Seguridad | `expiresAt = null` crea enlaces eternos. | Un token filtrado nunca caduca. | Media | **Cerrada** | DL-10: 7 días por defecto, configurable con `DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS`. `DiagramShareServiceTest`. |
| DT-05 | Colaboración | `sendCursor` sin conectar y cursoresinterpretados como coordenadas de pantalla. | Cursores en posiciones incorrectas con zoom/pan. | Media | **Cerrada con limitación** | DL-06: conversiones puras cliente→flujo y flujo→pantalla, filtrado de cursores antiguos y throttle en el hook existente. 9 tests de conversión; falta evidencia en navegador con dos usuarios. |
| DT-06 | UX | Invitados `VIEWER`/`COMMENTER` podían arrastrar nodos y usar la paleta. | La UI ofrecía acciones que el backend rechaza. | Media | **Cerrada en código** | DL-07: `readOnly` en el canvas, paleta y panel de propiedades ocultos, acciones de edición deshabilitadas. Falta ejecutar el E2E de roles. |
| DT-07 | UX | Sin estados de “enlace caducado” ni “sin conexión”. | Errores incomprensibles. | Media | **Cerrada** | DL-08: mensaje específico para 403/404 del share y banner de WebSocket perdido. 9 tests de `shareLink`. |
| DT-08 | QA | No existe E2E en navegador. | Flujos reales sin cubrir. | Alta | **Parcial** | DL-09: 6 tests escritos y descubiertos con `npx playwright test --list`, job `e2e` añadido a CI. **No ejecutados localmente**: sin Docker ni navegadores. |
| DT-09 | QA | 12 tests de Testcontainers se omiten sin Docker local. | Integración real (BD, migraciones, permisos) no verificada localmente. | Media | **Cerrada en CI, abierta localmente** | DL-13: el job `backend` falla si aparece `<skipped>[1-9]`. Local siguen omitiéndose 12 de 150; **omitida no es superada**. |
| DT-10 | Datos | `diagram_versions` sin `UNIQUE (diagram_id, version_number)`. | Versiones duplicadas bajo concurrencia. | Media | **Cerrada** | DL-11: V3 deduplica y añade `uq_diagram_versions_diagram_version`; test estático y test de integración (omitido sin Docker). |
| DT-11 | DevOps | Perfil `prod` no activado en Compose; sin imagen frontend, TLS ni healthcheck de API. | No hay despliegue reproducible. | Alta | **Cerrada en código; no ejecutada** | DL-12: `frontend/Dockerfile`, `frontend/nginx.conf`, `--profile prod`, healthchecks y `docs/DESPLIEGUE.md`. YAML válido; Docker/nginx no ejecutados localmente. |
| DT-12 | Observabilidad | Logging no estructurado y sin métricas de uso. | No se puede medir adopción ni diagnosticar producción. | Media | **Cerrada en código; sin scrape real** | DL-14: `X-Request-ID`, `diagramlab.http.requests`/`duration`, paths sanitizados y `/actuator/prometheus` autenticado. 13 tests nuevos; queda verificar un scrape real. |
| DT-13 | Dependencias | Avisos altos/críticos en dependencias de desarrollo. | Deuda de seguridad a medio plazo. | Baja | **Cerrada** | DL-13: Node 22, Vite 7.3.8, Vitest 5.1.1, React Router 7.18.6, Playwright 1.65.1; `npm audit --audit-level=high` -> 0. |
| DT-14 | Exportación | PNG/PDF en servidor no implementados; PNG depende de `foreignObject`. | Limitación de producto, no bloqueante para beta. | Baja | Aceptada | Revisar después del lanzamiento. |
| DT-15 | Seguridad | Rate limit en memoria por JVM y `X-Forwarded-For` no fiable si no lo sobrescribe un proxy de confianza. | Se puede eludir con varias réplicas o suplantando la cabecera. | Media | **Abierta** | Migrar el contador a un almacén compartido (Redis/DB) y sobrescribir la cabecera en un proxy de confianza. Documentado en el filtro y en `docs/DESPLIEGUE.md`. |

---

## 3. P1 — ejecutado

| ID | Tarea | Criterio de aceptación | Estado real | Evidencia |
|---|---|---|---|---|
| DL-06 | Cursores reales: `sendCursor` conectado al puntero, conversión cliente↔flujo↔pantalla con el viewport y limpieza de cursores antiguos. | Dos usuarios ven el cursor del otro en la posición correcta al hacer zoom/pan. | **Implementado con tests unitarios; sin demo en navegador.** | `cursorCoordinates.ts` (9 tests), `DiagramCanvas` (`onPointerMove` + viewport), `CursorOverlay` (`useViewport`). |
| DL-07 | UI por roles: canvas de solo lectura y ocultar acciones de edición para invitados sin `EDITOR`. | La interfaz nunca ofrece una acción rechazada por el backend. | **Implementado en código; el test E2E de roles no se ha ejecutado.** | `readOnly` en `DiagramCanvas`, nombre/undo/redo/restaurar/importar/eliminar/auto layout/plantillas y paleta bloqueados para invitados; `Comentarios` sigue disponible para `COMMENTER`/`EDITOR`. |
| DL-08 | Estados y recuperación: enlace caducado y WebSocket desconectado, además del restore del P0. | Errores comprensibles y accionables. | **Cerrado.** | `shareLink.test.ts` (9 tests), banner en `EditorPage`, conflicto 409 del P0. |
| DL-09 | Suite E2E (Playwright): login, autosave, 3 roles, enlace legacy, conflicto de versión y export/auditoría. | `npm run test:e2e` verde contra `docker compose up -d --build`; artefactos en CI. | **Suite escrita y descubierta; pendiente de ejecutar.** | `frontend/e2e/` (6 tests), `playwright.config.ts`, job `e2e` en `.github/workflows/ci.yml`. `npx playwright test --list` OK. |
| DL-10 | Hardening: token en fragmento, `Referrer-Policy`, expiración por defecto y rate limit en `/shared/**`. | Token fuera de logs/history; 403 al caducar; 429 tras N intentos. | **Cerrado con la limitación DT-15.** | `DiagramShareMapperTest`, `SecurityConfig`, `DiagramShareServiceTest`, `SharedRateLimitFilterTest`. |

**Salida real de P1:** implementación completa y verificada con tests unitarios, typecheck y build.
**No se declara beta cerrada** hasta ejecutar los 6 tests E2E en CI con Docker/Chromium y completar
el piloto con usuarios reales descrito en `docs/PILOTO_BETA.md` (preparado, no iniciado).

### Orden ejecutado

1. DL-06 + DL-07 + DL-08 (frontend, un dueño para evitar conflictos).
2. DL-10 (backend: fragmento, cabeceras, expiración y rate limit).
3. DL-09 (E2E sobre el resultado final).
4. Verificación y documentación (este fichero y los readmes).

### Verificación de P1

```text
frontend: npm run typecheck -> OK
          npm run test       -> 157/157 pruebas OK
          npm run build      -> OK
          npx playwright test --list -> 6 tests en 1 archivo
backend:  mvn -B test        -> 134 pruebas: 123 ejecutadas + 11 omitidas sin Docker, BUILD SUCCESS
```

Estas son las cifras de P1; la verificación final tras P2 está en la sección 4.

Corrección incluida durante la verificación: `vite.config.ts` restringe Vitest a `src/**` para que
no intente ejecutar el spec de Playwright (antes fallaba con “Playwright Test did not expect
test.describe() to be called here”).

---

## 4. P2 — ejecutado (operabilidad)

| ID | Tarea | Criterio de aceptación | Estado real | Evidencia |
|---|---|---|---|---|
| DL-11 | Datos: `UNIQUE (diagram_id, version_number)` y runbook de Flyway/backup. | Migración aplicable sobre datos duplicados; procedimiento de restore documentado. | **Cerrado en código; restore real pendiente.** | `V3__unique_diagram_versions.sql`, `JpaDiagramVersionRecorder`, `DiagramVersionMigrationTest`, test de integración y `docs/RUNBOOK_DATOS.md`. |
| DL-12 | Despliegue: perfil `prod` en Compose, imagen del frontend con nginx, healthchecks y TLS montado. | `--profile prod` detrás de HTTPS con health verde. | **Implementado y validado sintácticamente; Docker/nginx no ejecutados localmente.** | `frontend/Dockerfile`, `frontend/nginx.conf`, `backend/docker-compose.yml`, `docs/DESPLIEGUE.md`; YAML validado con Ruby. |
| DL-13 | CI/CD: build de imágenes, `npm audit`, Testcontainers obligatorios y release checklist. | Un PR con avisos altos, tests omitidos o E2E rojo no puede mergear. | **Cerrado en CI; E2E aún no ejecutada localmente.** | 4 jobs en `.github/workflows/ci.yml`, `docs/CHECKLIST_RELEASE.md`, `npm audit` -> 0. |
| DL-14 | Observabilidad y producto: métricas sin PII, logging estructurado, demo y onboarding. | Métricas etiquetadas y documentación de primera sesión y go/no-go. | **Cerrado en código; scrape y firmas pendientes.** | 13 tests de observabilidad, `demoDiagrams.ts` (14 tests), `docs/ONBOARDING.md`, `docs/CHECKLIST_RELEASE.md`. |

### Verificación de P2

```text
frontend (Node 22): npm run typecheck  -> OK
                    npm run test       -> 171/171 pruebas (17 archivos)
                    npm run build      -> OK
                    npx playwright test --list -> 6 tests descubiertos (NO ejecutados)
                    npm audit --audit-level=high -> 0 vulnerabilidades
backend  (JDK 21):  mvn -B test        -> 150 pruebas: 138 ejecutadas + 12 omitidas sin Docker
infra:              ruby -ryaml ...    -> docker-compose.yml y ci.yml válidos
                    docker/nginx       -> NO ejecutados localmente
```

Fuera de esa verificación quedan, y por tanto no se declaran superados: los 6 tests E2E, los
12 tests de integración, el build real de imágenes, la sintaxis de nginx en ejecución, el restore de
un dump, el scrape de `/actuator/prometheus` y el despliegue productivo.

### Cerrado en P2 (referencia)

| ID | Solución | Evidencia |
|---|---|---|
| DL-11 | V3 deduplica snapshots históricos y crea `uq_diagram_versions_diagram_version`; el recorder evita reintentos redundantes. | `mvn -B test` y `docs/RUNBOOK_DATOS.md`. |
| DL-12 | SPA servida por nginx con proxy `/api` y `/ws`, TLS desde archivos montados, logs sin `$args`/`Referer`, perfil `prod` y healthchecks. | YAML válido, `docs/DESPLIEGUE.md`. |
| DL-13 | Node 22, dependencias sin avisos altos, CI con 4 jobs y checklist de release. | `npm audit`, typecheck, tests, build y YAML de CI válido. |
| DL-14 | `X-Request-ID`, contador/temporizador con path sanitizado, tag `application=diagramlab`, botón «Cargar ejemplo» por motor y guía de onboarding. | 13 tests backend + 14 tests frontend; `/actuator/prometheus` autenticado. |

### Variables añadidas en P2

| Variable | Default | Uso |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `dev` | Perfil Spring en el contenedor; usar `prod` solo con TLS real. |
| `DIAGRAMLAB_HTTP_PORT` | `80` | Puerto host del servidor HTTP que redirige a HTTPS. |
| `DIAGRAMLAB_HTTPS_PORT` | `443` | Puerto host del servidor HTTPS de nginx. |
| `DIAGRAMLAB_TLS_CERT_PATH` | `./certs/fullchain.pem` | Certificado montado desde el host; nunca versionado. |
| `DIAGRAMLAB_TLS_KEY_PATH` | `./certs/privkey.pem` | Clave privada montada desde el host; nunca versionada. |

**Recomendación de go/no-go:** beta cerrada condicionada a E2E verde, restauración probada y piloto
con usuarios reales (`docs/PILOTO_BETA.md`, `docs/INVITACION_BETA.md` y `docs/FEEDBACK_BETA.md`);
**producción: no-go** hasta que QA, Desarrollo, DevOps y CEO firmen
`docs/CHECKLIST_RELEASE.md`. Todos los commits están locales, sin push.

---

## 5. Checklist para beta cerrada

| Requisito | Criterio | Estado actual | Brecha |
|---|---|---|---|
| Compartir extremo a extremo | Copiar enlace, abrirlo en privado y ver el diagrama con los 3 roles. | Código + tests unitarios + 6 tests E2E escritos y descubiertos. | Ejecutar E2E en CI con Docker y Chromium. |
| Roles en REST y WS | `VIEWER` no escribe, `COMMENTER` comenta y presencia, `EDITOR` edita. | 16 tests unitarios del interceptor WS y del controlador público; UI por roles implementada. | Integración WS con BD real y ejecución del E2E de roles. |
| Autosave coherente | Un update remoto no dispara `PUT`; conflicto 409 accionable. | Tests de store + test E2E de conflicto escrito. | Prueba real con dos pestañas. |
| CORS/CSRF sin proxy | Verbos `GET/POST/PUT/PATCH/DELETE` desde 4173 con `X-XSRF-TOKEN`. | `PATCH` en configuración + test unitario. | Matriz con `curl`. |
| Token seguro | Fragmento, `no-referrer`, caducidad y rate limit. | Implementado; `Cache-Control: no-store` se conserva; logs de nginx sin query ni `Referer`. | Ejecutar E2E; tasa distribuida y proxy de confianza (DT-15). |
| Interfaz coherente | Ninguna acción ofrecida sea rechazada por el backend. | Canvas de solo lectura, paleta y propiedades ocultas y acciones deshabilitadas; «Cargar ejemplo» solo con lienzo vacío y permisos. | Confirmarlo en el E2E de los 3 roles. |
| CI | Frontend, backend, imágenes y E2E en verde con Docker. | Unit tests verdes localmente; 4 jobs configurados; integraciones omitidas en local pero prohibidas en CI. | Ejecutar CI completa sobre el commit candidato. |
| Onboarding | Primera sesión guiada y ejemplo editable. | `docs/ONBOARDING.md` + factory con 14 tests. | Validar comprensión con usuarios del piloto. |
| Usuarios reales | 3 usuarios probando con feedback registrado. | Paquete documental preparado en `docs/PILOTO_BETA.md`, `docs/INVITACION_BETA.md` y `docs/FEEDBACK_BETA.md`; piloto no iniciado. | Conseguir URL, candidato congelado y testers; enviar invitaciones, ejecutar sesiones y registrar hallazgos. |

---

## 6. Checklist para productivo

| Requisito | Criterio | Estado actual | Brecha |
|---|---|---|---|
| Cero P0/P1 abiertos | Todas las checklists anteriores en verde. | P0 y P1 cerrados en código y tests; E2E y piloto (`docs/PILOTO_BETA.md`) pendientes. | Ejecutar E2E y piloto antes de firmar la beta. |
| Despliegue reproducible | Clone limpio + `docker compose --profile prod up -d --build` detrás de HTTPS. | Imágenes, nginx, TLS montado y runbook documentados; YAML validado. | Ejecutar Docker/nginx en un host real y repetir el smoke test. |
| Datos protegidos | Backups restaurables, runbook de migraciones y secretos fuera del repo. | V3 y `docs/RUNBOOK_DATOS.md` listos; certificados y credenciales fuera del repo. | Restaurar un dump en entorno limpio y verificar `validate`. |
| Seguridad | Token sin fugar, rate limit, HTTPS, CSRF cross-origin y `npm audit` sin avisos altos. | Fragmento, `no-referrer`, caducidad, 429, TLS y `npm audit` en 0. | DT-15 (tasa compartida y proxy de confianza). |
| Operabilidad | Healthchecks, métricas sin PII, logs estructurados y rollback probado. | Filtros, métricas y healthchecks implementados; procedimiento de rollback documentado. | Scrape real de `/actuator/prometheus` y rollback ejecutado. |
| Negocio | CEO firma MVP, métricas de adopción y criterios de rollback. | `docs/CHECKLIST_RELEASE.md` con criterios y casillas en «Pendiente». | Firmas de QA, Desarrollo, DevOps y CEO; beta y producción no declaradas. |

---

## 7. Cerrado en P1 (referencia)

| ID | Solución | Evidencia |
|---|---|---|
| DL-06 | `clientToFlow`/`flowToScreen`/`isFreshCursor`; `DiagramCanvas.onPointerMove` publica coordenadas de flujo con el viewport actual; `CursorOverlay` transforma a pantalla. | `cursorCoordinates.test.ts` (9 tests), typecheck y build. |
| DL-07 | `readOnly` bloquea arrastre, conexiones, borrado y drop; `EditorPage` oculta paleta y propiedades y deshabilita las acciones de edición para invitados sin `EDITOR`. | Revisión de código + tests E2E escritos (sin ejecutar). |
| DL-08 | `readShareToken` y `shareLoadErrorMessage` en `shareLink.ts`; banner de WebSocket desconectado en `EditorPage`. | `shareLink.test.ts` (9 tests). |
| DL-09 | Playwright con 6 tests: registro/login, autosave, 3 roles, token legacy, conflicto de versión y export/auditoría; job `e2e` en CI. | `npx playwright test --list` (6 tests). **Suite no ejecutada localmente.** |
| DL-10 | URL `<base>/editor/{id}#share={token}`; `Referrer-Policy: no-referrer`; expiración por defecto de 7 días; filtro de 60 req/60 s con `429` RFC 7807 y `Retry-After`. | `DiagramShareMapperTest`, `DiagramShareServiceTest`, `SharedRateLimitFilterTest`, `mvn -B test`. |

### Variables añadidas en P1

| Variable | Default | Uso |
|---|---|---|
| `DIAGRAMLAB_SHARE_DEFAULT_EXPIRATION_DAYS` | `7` | Caducidad de shares creados sin `expiresAt`. |
| `DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS` | `60` | Peticiones permitidas por IP y ventana en `/api/v1/shared/**`. |
| `DIAGRAMLAB_SHARE_RATE_LIMIT_WINDOW_SECONDS` | `60` | Tamaño de la ventana deslizante en segundos. |

---

## 8. Cerrado en P0 (referencia)

| ID | Solución | Evidencia |
|---|---|---|
| DL-01 | `DiagramShareMapper` generaba `<base>/editor/{id}?share={token}` (ahora `#share=` en P1); `GET /shared/{token}/role`; frontend usa rutas públicas sin doble prefijo. | `DiagramShareMapperTest`, `PublicShareControllerTest`, `collaboration.test.ts`. |
| DL-02 | Interceptor STOMP con roles y `ShareTokenValidator.findRole`. | `DestinationAuthorizationInterceptorTest` (16 casos), `ShareTokenValidatorTest`. |
| DL-03 | `expectedVersion`, 409, `applyRemoteSnapshot`, restore con versión. | `diagramStore.collab.test.ts`, tests de versión del backend. |
| DL-04 | `PATCH` en `CorsConfig`; CSRF y Basic Auth conservados. | `CorsConfigTest`, `api.test.ts`. |
| DL-05 | Readmes y DTOs alineados con el código. | Este documento y los readmes. |

---

## 9. Reglas de ejecución

1. Analizar antes de implementar y proponer plan para cada feature mayor.
2. Un dueño por archivo; cada fix lleva un test que fallaba antes.
3. Verificar con Node 22 `npm run typecheck`, `npm run test`, `npm run build`,
   `npx playwright test --list` y `npm audit --audit-level=high`, además de `mvn -B test` con JDK 21,
   tras cada cambio mayor; ejecutar la E2E real donde haya Docker y navegadores.
4. Textos de UI y errores en español; identificadores de código en inglés.
5. No dejar TODOs ni declarar una función implementada sin evidencia de test o ejecución.
6. Actualizar este fichero y los readmes al cerrar cada hito.
