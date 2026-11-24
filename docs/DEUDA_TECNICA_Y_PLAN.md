# Deuda técnica y plan hacia beta / productivo

> **Estado del documento:** actualizado tras ejecutar P1 (DL-06…DL-10) sobre `d24e9c4`.
> **Fuente de verdad:** este fichero, `readme.md` (sección “Estado actual y plan senior”) y
> `backend/README.md`. Si cambia el código, se actualizan los tres.
> **Regla:** no marcar nada como “hecho” sin test o ejecución que lo demuestre. “Omitido” no es
> “superado”, y “test escrito” no es “test ejecutado”.

---

## 1. Panorama

| Hito | Estado | Evidencia actual | Siguiente acción |
|---|---|---|---|
| P0 — desbloqueo del flujo principal | **Cerrado** | Share SPA + roles REST/WS + `expectedVersion` + `applyRemoteSnapshot` + `PATCH` en CORS. Frontend 139/139, backend 128 (117 ejecutadas + 11 omitidas sin Docker). | Ninguna; registrado en la sección 8. |
| P1 — colaboración y seguridad creíbles | **Implementado y verificado con tests unitarios; no declarado listo para beta** | Cursores con conversión de viewport, canvas de solo lectura por rol, mensajes de share/WS, URL con fragmento, `Referrer-Policy`, caducidad por defecto y rate limit. Frontend 157/157 + build; backend 134 pruebas (123 ejecutadas + 11 omitidas); 6 tests E2E descubiertos. | Ejecutar la suite E2E en CI con Docker y Chromium; después abrir el piloto con 2–3 usuarios reales. |
| P2 — operabilidad | **Pendiente** | Sin perfil `prod` operativo, sin backup probado, sin build de imágenes en CI. | Ejecutar DL-11 → DL-14 tras validar P1 en navegador. |
| Beta cerrada | **No alcanzada todavía** | El código y los unit tests están listos, pero los 6 tests E2E **no se ejecutaron localmente** (sin Docker ni navegadores) y no hay usuarios reales probando. | Ejecutar `npm run test:e2e` en CI y reclutar el piloto. |
| Productivo | **No alcanzado** | Sin despliegue, backups, métricas ni go/no-go firmado. | Completar P2 y la checklist de la sección 6. |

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
| DT-09 | QA | 11 tests de Testcontainers se omiten sin Docker local. | Integración real (BD, migraciones, permisos) no verificada localmente. | Media | **Abierta** | `mvn -B test` con Docker disponible y exigirlo en CI (DL-13). |
| DT-10 | Datos | `diagram_versions` sin `UNIQUE (diagram_id, version_number)`. | Versiones duplicadas bajo concurrencia. | Media | Abierta | DL-11: migración + prueba de integración. |
| DT-11 | DevOps | Perfil `prod` no activado en Compose; sin imagen frontend, TLS ni healthcheck de API. | No hay despliegue reproducible. | Alta | Abierta | DL-12. |
| DT-12 | Observabilidad | Logging no estructurado y sin métricas de uso. | No se puede medir adopción ni diagnosticar producción. | Media | Abierta | DL-14. |
| DT-13 | Dependencias | `npm audit` reporta avisos en Vite 4, Vitest 0.34 y React Router 6. | Deuda de seguridad a medio plazo. | Baja | Abierta | P2: plan de actualización con CI verde. |
| DT-14 | Exportación | PNG/PDF en servidor no implementados; PNG depende de `foreignObject`. | Limitación de producto, no bloqueante para beta. | Baja | Aceptada | Revisar después del lanzamiento. |
| DT-15 | Seguridad | Rate limit en memoria por JVM y `X-Forwarded-For` no fiable si no lo sobrescribe un proxy de confianza. | Se puede eludir con varias réplicas o suplantando la cabecera. | Media | **Nueva, abierta** | DL-12/DL-13: tasa compartida (Redis/DB) y cabecera sobrescrita por proxy de confianza. Documentado en el filtro. |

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
el piloto con usuarios reales.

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

Corrección incluida durante la verificación: `vite.config.ts` restringe Vitest a `src/**` para que
no intente ejecutar el spec de Playwright (antes fallaba con “Playwright Test did not expect
test.describe() to be called here”).

---

## 4. P2 — deuda pendiente para productivo

| ID | Tarea | Criterio de aceptación | Estado |
|---|---|---|---|
| DL-11 | Datos: `UNIQUE (diagram_id, version_number)`, runbook de Flyway y backup/restore probado. | Restaurar un dump en entorno limpio sin errores de `validate`. | Pendiente |
| DL-12 | Despliegue: perfil `prod` en Compose, imagen del frontend con nginx, healthchecks, TLS y secretos. | `docker compose --profile prod up -d` detrás de HTTPS con health verde. | Pendiente |
| DL-13 | CI/CD: build de imágenes, `npm audit`, Testcontainers obligatorios, E2E verde y release checklist. | Un PR sin Docker o con E2E rojo no puede mergear. | Pendiente (job E2E añadido en P1, aún sin ejecutar). |
| DL-14 | Observabilidad y producto: métricas sin PII, logging estructurado, onboarding y datos de demo. | Dashboard de métricas y decisión documentada de go/no-go. | Pendiente |

---

## 5. Checklist para beta cerrada

| Requisito | Criterio | Estado actual | Brecha |
|---|---|---|---|
| Compartir extremo a extremo | Copiar enlace, abrirlo en privado y ver el diagrama con los 3 roles. | Código + tests unitarios + 6 tests E2E escritos. | Ejecutar E2E en CI con Docker y Chromium. |
| Roles en REST y WS | `VIEWER` no escribe, `COMMENTER` comenta y presencia, `EDITOR` edita. | 16 tests unitarios del interceptor WS y del controlador público; UI por roles implementada. | Integración WS con BD real y ejecución del E2E de roles. |
| Autosave coherente | Un update remoto no dispara `PUT`; conflicto 409 accionable. | Tests de store + test E2E de conflicto escrito. | Prueba real con dos pestañas. |
| CORS/CSRF sin proxy | Verbos `GET/POST/PUT/PATCH/DELETE` desde 4173 con `X-XSRF-TOKEN`. | `PATCH` en configuración + test unitario. | Matriz con `curl`. |
| Token seguro | Fragmento, `no-referrer`, caducidad y rate limit. | Implementado; `Cache-Control: no-store` se conserva. | Ejecutar E2E; tasa distribuida y proxy de confianza (DT-15). |
| Interfaz coherente | Ninguna acción ofrecida sea rechazada por el backend. | Canvas de solo lectura, paleta y propiedades ocultas y acciones deshabilitadas. | Confirmarlo en el E2E de los 3 roles. |
| CI | Frontend, backend y E2E en verde con Docker. | Unit tests verdes localmente; job E2E configurado; integraciones omitidas sin Docker. | Ejecutar CI completa; exigir Docker (DL-13). |
| Usuarios reales | 2–3 usuarios probando con feedback registrado. | No iniciado. | Plan de piloto (DL-14). |

---

## 6. Checklist para productivo

| Requisito | Criterio | Estado actual | Brecha |
|---|---|---|---|
| Cero P0/P1 abiertos | Todas las checklists anteriores en verde. | P0 cerrado; P1 implementado y verificado con unit tests; E2E sin ejecutar. | Ejecutar E2E y piloto antes de firmar P1. |
| Despliegue reproducible | Clone limpio + `docker compose up -d --build` en <10 min. | No. | DL-12. |
| Datos protegidos | Backups restaurables, runbook de migraciones y secretos fuera del repo. | No. | DL-11. |
| Seguridad | Token sin fugar, rate limit, HTTPS, CSRF cross-origin y `npm audit` sin avisos altos. | Fragmento, `no-referrer`, caducidad y 429 implementados. | DT-15, DL-12, DL-13. |
| Operabilidad | Healthchecks, métricas sin PII, logs estructurados y rollback probado. | No. | DL-12, DL-14. |
| Negocio | CEO firma MVP, métricas de adopción y criterios de rollback. | No. | DL-14. |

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
3. Verificar `npm run typecheck`, `npm run test`, `npm run build`, `npx playwright test --list` y
   `mvn -B test` tras cada cambio mayor; ejecutar la E2E real donde haya Docker y navegadores.
4. Textos de UI y errores en español; identificadores de código en inglés.
5. No dejar TODOs ni declarar una función implementada sin evidencia de test o ejecución.
6. Actualizar este fichero y los readmes al cerrar cada hito.
