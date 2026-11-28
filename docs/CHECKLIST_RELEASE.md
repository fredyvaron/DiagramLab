# Checklist de release de DiagramLab

Esta checklist es la puerta de salida hacia una beta cerrada y, después, hacia producción.
**Ningún punto se marca por anticipado**: requiere evidencia de CI, de un despliegue real o de la
firma de la persona responsable.

## 1. Antes del release

| Comprobación | Evidencia requerida | Estado |
|---|---|---|
| CI `frontend` verde | `npm ci`, `npm audit --audit-level=high`, `npm run test`, `npm run typecheck`, `npm run build` | **CI verde** (180/180, 0 vulnerabilidades, build); run `46176837788` |
| CI `backend` verde | `mvn -B test` **sin pruebas omitidas** (Testcontainers/PostgreSQL 16 ejecutados) | **CI verde** (151/151, 0 omitidas); run `46176837788` |
| CI `images` verde | Imágenes `api` y `web` construidas desde el commit candidato | **CI verde** (`api` y `web`); run `46176837788` |
| CI `e2e` verde | 6 tests Playwright ejecutados con Chromium y API en Docker; reporte adjunto si falla | **CI verde** (6/6); run `46176837788` |
| Smoke de carga y WS | k6 + Node 22 según `docs/PRUEBAS_CARGA.md`; umbrales y `CONNECTED` STOMP | Local OK (REST smoke 160/160 checks; estrés 50 VUs 31690/31690 checks, p(95)=478.71 ms, evidencia en `docs/EVIDENCIA_PRUEBA_ESTRES.md`; rate limit 60/60 + `429`; STOMP `CONNECTED`); estrés contra host público pendiente |
| Deuda P0/P1 cerrada | `docs/DEUDA_TECNICA_Y_PLAN.md` sin brechas abiertas en la checklist de beta | Pendiente: código/tests/E2E y CI cerrados; falta el piloto con usuarios reales |
| Backup reciente | Dump `pg_dump -Fc` generado y probado con `pg_restore` según `docs/RUNBOOK_DATOS.md` | Pendiente |
| Secreta rotada | Contraseña de base de datos propia del entorno, fuera del repositorio | Pendiente |
| TLS válido | Certificado real para el host público, montado en `backend/certs/` | Pendiente |
| Prometheus verificado | Scrape autenticado de `/actuator/prometheus`; métricas `diagramlab.http.*` sin tokens en etiquetas | Pendiente |
| Onboarding revisado | `docs/ONBOARDING.md` validado con un usuario nuevo | Pendiente |
| Piloto beta ejecutado | 3 sesiones según `docs/PILOTO_BETA.md`, feedback en `docs/FEEDBACK_BETA.md` e invitación/consentimiento en `docs/INVITACION_BETA.md` | Pendiente |

«Local OK» significa evidencia ejecutada en el entorno de desarrollo con Node 22, JDK 21, Docker y
Chromium; **no** sustituye a un despliegue real. La CI sobre el commit candidato (`78eaeae`) sí se
ejecutó y quedó verde en los cuatro jobs; los cambios posteriores son solo documentación.
Las cifras y comandos están en `readme.md` (sección «Verificación») y en
`docs/PRUEBAS_CARGA.md`.

## 2. Despliegue

1. Congelar el commit candidato y crear un tag con la versión.
2. Ejecutar `docs/RUNBOOK_DATOS.md` → backup completo antes de cualquier migración.
3. Desplegar con `docker compose -f backend/docker-compose.yml --profile prod up -d --build`.
4. Comprobar `docker compose -f backend/docker-compose.yml ps`: `postgres`, `api` y `web` saludables.
5. Verificar `curl -fsS https://<host>/health` y `curl -fsS http://localhost:8081/actuator/health`.
6. Repetir la prueba de humo de la sección 3 desde un navegador limpio.
7. Verificar el scrape autenticado contra la API:
   `curl -u <usuario> http://localhost:8081/actuator/prometheus | grep diagramlab_http`.
   Sustituir `<usuario>` por credenciales del entorno; no pegar secretos en el repositorio.
8. Repetir las sondas de `docs/PRUEBAS_CARGA.md` contra el host desplegado antes de firmar. Para una
   VM de GCP, la guía paso a paso está en `docs/DESPLIEGUE_GCP.md` (**no ejecutada todavía**).

## 3. Prueba de humo en navegador

La suite E2E local (6/6) ya cubre registro/login, autosave, tres roles, enlace legacy, conflicto de
versión y exportación. La tabla siguiente es la comprobación manual **sobre el host desplegado**,
que sigue pendiente.

| Flujo | Resultado esperado |
|---|---|
| Registro e inicio de sesión | Dashboard carga con proyectos reales; sin contraseñas en `localStorage`. |
| Crear proyecto y diagrama | El editor abre con `[data-diagram-canvas]` y guarda en la API. |
| Cargar ejemplo | Con el lienzo vacío aparece «Cargar ejemplo»; al pulsarlo se cargan nodos válidos y se puede deshacer. |
| Autosave y recarga | El badge muestra «Guardado en la API» y el nombre sobrevive a la recarga. |
| Compartir | La URL copiada usa `#share=`; abre en navegación privada con el rol correcto. |
| Roles | `VIEWER` sin Guardar ni pan/edición; `COMMENTER` puede comentar; `EDITOR` puede editar y guardar. |
| Conflicto de versión | Un guardado obsoleto muestra «Otro usuario guardó cambios…». |
| Versiones y comentarios | Listar y restaurar una versión; crear y resolver un comentario. |
| Exportación | Descargar JSON, SVG y auditoría Markdown sin errores. |

La beta cerrada exige además el piloto con usuarios reales: plan, guion y puertas de entrada en
`docs/PILOTO_BETA.md`, invitación y consentimiento en `docs/INVITACION_BETA.md`, y formulario,
registro de sesiones e incidencias en `docs/FEEDBACK_BETA.md`. El paquete está **preparado, no
iniciado**: no hay URL, testers ni sesiones, y ninguna casilla se marca por anticipado.

## 4. Go / no-go

| Responsable | Criterio | Firma |
|---|---|---|
| QA | CI verde, E2E ejecutado y prueba de humo completada | Pendiente |
| Desarrollo | Contratos REST/WS y migraciones validadas; sin TODOs en el código del release | Pendiente |
| DevOps | Despliegue reproducible, health verdes, backup restaurado y TLS válido | Pendiente |
| QA + Producto | Piloto con 3 usuarios reales completado; sin S1/S2 abiertos e incidencias S3 con dueño y decisión según `docs/FEEDBACK_BETA.md` | Pendiente |
| Producto (CEO) | Alcance del MVP aceptado, métricas acordadas y criterios de rollback | Pendiente |

**Regla de no-go:** cualquier casilla «Pendiente» o cualquier test omitido bloquea el release.
«Omitido» nunca se interpreta como «superado».

## 5. Rollback

1. Detener `web` y `api`: `docker compose -f backend/docker-compose.yml stop web api`.
2. Restaurar la imagen anterior: cambiar las etiquetas usadas en `docker-compose.yml` por las del
   último tag bueno y repetir `docker compose ... up -d --build`.
3. Si el problema es de datos, ejecutar el restore de `docs/RUNBOOK_DATOS.md` en un entorno
   desechable primero; **no** restaurar un dump sobre producción sin validarlo antes.
4. Registrar la incidencia, el commit implicado y la decisión de reintento antes de publicar de nuevo.
