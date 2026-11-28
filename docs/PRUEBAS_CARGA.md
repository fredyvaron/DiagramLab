# Pruebas de carga y estrés de DiagramLab

Esta guía permite reproducir la verificación de rendimiento contra una API propia. Incluye tres
scripts independientes porque el flujo REST, el límite de enlaces compartidos y WebSocket/STOMP
tienen comportamientos distintos:

| Script | Qué mide | Herramienta |
|---|---|---|
| `load-tests/diagramlab-load.js` | Flujo REST autenticado: health, registro, login, CSRF, proyecto, diagrama, actualizaciones con `expectedVersion` y lectura final. | k6 |
| `load-tests/rate-limit.js` | Límite por IP de `/api/v1/shared/**`: número de `200`, primer `429` y cabecera `Retry-After`. | k6 |
| `load-tests/websocket-stomp-check.js` | Handshake `ws://.../ws` y respuesta `CONNECTED` de STOMP. No genera métricas de carga. | Node 22 |

> **Importante:** no se han ejecutado pruebas de carga contra GCP ni contra producción. Los
> resultados de esta página son de una API local con perfil `dev`, PostgreSQL 16 en Docker y k6
> en el mismo equipo. Sirven como línea base, no como promesa de capacidad en Internet.

## 1. Requisitos

```bash
# macOS (verificado)
brew install k6                    # k6 v2.4.0

# Comprobar versiones
k6 version
node -v                            # 22.x; se usó v22.23.4
```

La API debe estar arriba y el puerto debe coincidir con `DIAGRAMLAB_API_URL` (por defecto
`http://localhost:8081`):

```bash
curl -fsS http://localhost:8081/actuator/health
# {"groups":["liveness","readiness"],"status":"UP"}
```

Si la API no está arriba, ver la sección «Puesta en marcha» de `readme.md`. Los scripts crean
usuarios, proyectos y diagramas reales: ejecútalos contra una base de datos de prueba o acepta
que esos datos quedarán almacenados. No se crean credenciales secretas: la contraseña por defecto
de la prueba es `LoadTest!2026` y se puede cambiar con `DIAGRAMLAB_LOAD_PASSWORD`.

## 2. Prueba REST: carga y estrés

Ejecución completa (perfil por defecto del script):

```bash
k6 run load-tests/diagramlab-load.js
```

Escenarios por defecto:

| Stage | Duración | VUs objetivo |
|---|---|---|
| Baseline | 30 s | 5 |
| Carga sostenida | 1 min | 20 |
| Estrés | 1 min | 50 |
| Recuperación | 30 s | 0 |

Umbrales que hacen fallar la ejecución:

| Métrica | Umbral |
|---|---|
| `http_req_failed` | `< 5 %` |
| `checks` | `> 95 %` |
| `http_req_duration` | `p(95) < 2000 ms` |

Smoke rápido antes de una ejecución larga o contra un entorno nuevo:

```bash
DIAGRAMLAB_LOAD_SMOKE=true \
DIAGRAMLAB_UPDATES_PER_ITERATION=1 \
DIAGRAMLAB_NODES=3 \
k6 run load-tests/diagramlab-load.js
```

El modo smoke mantiene los umbrales y solo reduce los stages a `5 s → 1 VU` y `5 s → 2 VUs`.
`DIAGRAMLAB_NODES` controla el tamaño del documento guardado en `content JSONB`;
`DIAGRAMLAB_THINK_SECONDS` (por defecto `0.2`) simula el tiempo de lectura del usuario.

Variables principales:

| Variable | Default | Uso |
|---|---|---|
| `DIAGRAMLAB_API_URL` | `http://localhost:8081` | Origen de la API; para HTTPS usar `https://tu-host`. |
| `DIAGRAMLAB_LOAD_PASSWORD` | `LoadTest!2026` | Contraseña de los usuarios creados por la prueba. |
| `DIAGRAMLAB_LOAD_SMOKE` | `false` | `true` activa los stages cortos. |
| `DIAGRAMLAB_UPDATES_PER_ITERATION` | `3` | Actualizaciones secuenciales por diagrama. |
| `DIAGRAMLAB_NODES` | `10` | Nodos del documento de prueba. |
| `DIAGRAMLAB_THINK_SECONDS` | `0.2` | Pausa al final de cada iteración. |

Cada petición lleva el tag `endpoint` (`register`, `login`, `csrf`, `createProject`,
`createDiagram`, `updateDiagram`, `getDiagram`, `health`), así que el resumen de k6 permite ver qué
operación degradó la latencia. El flujo excluye deliberadamente `/api/v1/shared/**`: allí el
límite por IP dominaría las respuestas y no mediría la capacidad del editor.

## 3. Límite de enlaces compartidos

El filtro usa una ventana deslizante **en memoria por JVM** (DT-15). Para medir el default de
producción, reinicia la API antes de la sonda y no ejecutes otras peticiones `/api/v1/shared/**`
desde la misma IP en esa ventana:

```bash
k6 run load-tests/rate-limit.js
```

La sonda crea su propio usuario, proyecto, diagrama y share, y luego llama 65 veces a
`GET /api/v1/shared/{token}/role` (el límite por defecto es 60). Espera `200` hasta agotar la
ventana y después `429` con `Retry-After`. Si el entorno tiene otro límite:

```bash
DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS=1000 k6 run load-tests/rate-limit.js
```

En el resumen de esta sonda, `http_req_failed` no es un error: los `429` son la respuesta esperada
y se comprueban explícitamente con `checks`.

## 4. WebSocket y STOMP

k6 no tiene soporte nativo de STOMP. Este script comprueba únicamente que el handshake y el frame
`CONNECT` funcionan; **no mide concurrencia ni latencia de mensajería**:

```bash
# Node 22 o superior: WebSocket global
node load-tests/websocket-stomp-check.js

# Contra el stack publicado en HTTPS/WSS
DIAGRAMLAB_WS_URL=wss://tu-host/ws \
DIAGRAMLAB_WS_ORIGIN=https://tu-host \
node load-tests/websocket-stomp-check.js
```

El interceptor exige una sesión autenticada o un `X-Share-Token` no vacío en `CONNECT`. La sonda
envía el valor `ws-smoke-token` por defecto; se puede sustituir con
`DIAGRAMLAB_WS_SHARE_TOKEN=<token-real>`. Esto valida que el broker acepta la conexión, **no** que
un token habilite destinos concretos: la autorización de `SUBSCRIBE`/`SEND` se comprueba con los
tests del backend y con la prueba E2E de roles.

## 5. Resultados observados localmente (2026-11-28)

API local con `SPRING_PROFILES_ACTIVE=dev`, PostgreSQL 16, k6 v2.4.0 y Node v22.23.4. El smoke,
la sonda de compartidos y STOMP se ejecutaron con el límite por defecto `60/60 s`; la prueba de
estrés completa corrió con la API en `1000` para E2E, sin efecto en el resultado porque ese script
no usa `/api/v1/shared/**`:

```text
GET /actuator/health -> {"groups":["liveness","readiness"],"status":"UP"}

DIAGRAMLAB_LOAD_SMOKE=true DIAGRAMLAB_UPDATES_PER_ITERATION=1 DIAGRAMLAB_NODES=3 \
  k6 run load-tests/diagramlab-load.js
  -> 20 iteraciones, 160 peticiones, 160/160 checks, 0% http_req_failed
  -> p(95)=135.7 ms, p(90)=134.26 ms, max=150.37 ms
  -> umbrales checks, http_req_failed y http_req_duration en verde

k6 run load-tests/diagramlab-load.js                 # ejecución completa, hasta 50 VUs
  -> 3169 iteraciones, 31690 peticiones, 31690/31690 checks, 0% http_req_failed
  -> p(95)=478.71 ms, p(90)=267.35 ms, max=8.76 s, 175.55 peticiones/s
  -> umbrales checks, http_req_failed y http_req_duration en verde
  -> salida completa e interpretación: docs/EVIDENCIA_PRUEBA_ESTRES.md

k6 run load-tests/rate-limit.js
  -> 11/11 checks, 60 respuestas 200, 5 respuestas 429 con Retry-After
  -> "no se aceptan mas de 60 peticiones por ventana" en verde

node load-tests/websocket-stomp-check.js
  -> OK: STOMP CONNECTED recibido de ws://localhost:8081/ws
```

## 6. Cómo interpretar un resultado

- **Umbrales en verde**: la línea base local cumple los objetivos definidos; no implica que un
  despliegue remoto vaya a cumplirlos.
- **`checks` por debajo del 95 %**: revisa el `console.warn` de k6; muestra el `endpoint`, el
  código HTTP y el cuerpo recortado de la respuesta inesperada.
- **`p(95)` alto pero sin errores**: compara el resumen por `endpoint`; el cuello puede estar en
  `updateDiagram` (JSONB y `@Version`), no en el frontend.
- **`http_req_failed` alto en `diagramlab-load.js`**: busca `401`/`403` (sesión o CSRF) o `409`
  (versiones); este script usa `expectedVersion` secuencial y no debería ver conflictos.
- **`429` en la sonda de compartidos**: es el comportamiento correcto tras 60 peticiones desde la
  misma IP. Si aparece desde la petición 1, otra prueba consumió la ventana o el límite está
  configurado más bajo.
- **STOMP en `FALLO`**: comprueba `DIAGRAMLAB_WS_URL`, el origen permitido por CORS, el proxy
  `/ws` y que el servidor no esté detrás de un balanceador sin soporte WebSocket.

Antes de ejecutar estas pruebas contra un despliegue compartido, avisa al responsable del entorno:
la prueba REST crea datos y el pico de 50 VUs puede afectar a otros usuarios. Para GCP, apunta
`DIAGRAMLAB_API_URL=https://tu-host` y `DIAGRAMLAB_WS_URL=wss://tu-host/ws`; no publiques los
resultados ni tokens en el repositorio. La guía de despliegue está en `docs/DESPLIEGUE_GCP.md`.
