# Evidencia: prueba de estrés REST con k6 (50 VUs)

Este documento conserva la salida real de la ejecución completa (no el modo smoke) de
`load-tests/diagramlab-load.js` y explica qué significa cada cifra. Es evidencia **local**, no un
resultado de GCP ni de producción.

- **Fecha:** 2026-11-28.
- **Comando:** `k6 run load-tests/diagramlab-load.js`.
- **Entorno:** API Spring Boot con perfil `dev` en `http://localhost:8081`, PostgreSQL 16 en Docker
  y k6 v2.4.0 en el mismo equipo. No hay proxy, TLS ni balanceador en el camino.
- **Alcance:** flujo REST autenticado. La API estaba arrancada con
  `DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS=1000` para las pruebas E2E, pero este script **no llama
  a `/api/v1/shared/**`**, así que ese valor no influye en el resultado.
- **Datos:** cada iteración crea un usuario, un proyecto y un diagrama reales. La contraseña
  usada es la de prueba por defecto `LoadTest!2026`.

## 1. Salida completa de k6

```text
         /\      Grafana   /‾‾/
    /\  /  \     |\  __   /  /
   /  \/    \    | |/ /  /   ‾‾\
  /          \   |   (  |  (‾)  |
 / __________ \  |_|\_\  \_____/


     execution: local
        script: load-tests/diagramlab-load.js
        output: -

     scenarios: (100.00%) 1 scenario, 50 max VUs, 3m15s max duration (incl. graceful stop):
              * authenticatedRest: Up to 50 looping VUs for 3m0s over 4 stages (gracefulRampDown: 15s, exec: authenticatedRest, gracefulStop: 30s)



  █ THRESHOLDS

    checks
    ✓ 'rate>0.95' rate=100.00%

    http_req_duration
    ✓ 'p(95)<2000' p(95)=478.71ms

    http_req_failed
    ✓ 'rate<0.05' rate=0.00%


  █ TOTAL RESULTS

    checks_total.......: 31690   175.553315/s
    checks_succeeded...: 100.00% 31690 out of 31690
    checks_failed......: 0.00%   0 out of 31690

    ✓ health 200 y UP
    ✓ POST register -> 201
    ✓ POST login -> 200
    ✓ GET csrf -> 200
    ✓ POST createProject -> 201
    ✓ POST createDiagram -> 201
    ✓ PUT updateDiagram -> 200
    ✓ GET getDiagram -> 200

    HTTP
    http_req_duration..............: avg=95.35ms min=385µs    med=9.91ms  p(90)=267.35ms p(95)=478.71ms max=8.76s
      { expected_response:true }...: avg=95.35ms min=385µs    med=9.91ms  p(90)=267.35ms p(95)=478.71ms max=8.76s
    http_req_failed................: 0.00% 0 out of 31690
    http_reqs......................: 31690 175.553315/s

    EXECUTION
    iteration_duration.............: avg=1.15s   min=472.66ms med=707.6ms p(90)=2.35s    p(95)=2.76s    max=11.57s
    iterations.....................: 3169  17.555332/s
    vus............................: 1     min=1          max=50
    vus_max........................: 50    min=50         max=50

    NETWORK
    data_received..................: 77 MB 426 kB/s
    data_sent......................: 54 MB 298 kB/s




running (3m00.5s), 00/50 VUs, 3169 complete and 0 interrupted iterations
authenticatedRest ✓ [======================================] 00/50 VUs  3m0s
```

## 2. Qué significa cada bloque

### `execution` y `scenarios`

Indica que k6 corrió en local, un único escenario (`authenticatedRest`) con hasta **50 usuarios
virtuales (VUs)** durante 3 minutos, más 15 s de bajada gradual y 30 s de gracia: 3m15s es el
tiempo máximo permitido, no el tiempo consumido. Los cuatro stages del script son:

| Stage | Duración | VUs objetivo |
|---|---|---|
| Baseline | 30 s | 5 |
| Carga sostenida | 1 min | 20 |
| Estrés | 1 min | 50 |
| Recuperación | 30 s | 0 |

`00/50 VUs` al final y `0 interrupted iterations` significan que la bajada terminó limpia: no
quedaron iteraciones cortadas al detenerse la prueba.

### `THRESHOLDS` (umbrales)

Los umbrales son objetivos definidos en el proyecto; **si uno falla, k6 termina con error** aunque
la prueba haya completado los 3 minutos.

| Umbral | Criterio | Resultado | Lectura |
|---|---|---|---|
| `checks` | `rate > 0.95` | **100.00 %** | Todas las validaciones pasaron. |
| `http_req_failed` | `rate < 0.05` | **0.00 %** | Ninguna petición devolvió error de red ni 4xx/5xx inesperado. |
| `http_req_duration` | `p(95) < 2000 ms` | **478.71 ms** | El 95 % de las peticiones tardó menos de 479 ms, muy por debajo del límite de 2 s. |

### `TOTAL RESULTS`

- **`checks_total = 31690` y `iterations = 3169`:** cada iteración hace **10 peticiones con su
  validación** (health, registro, login, CSRF, crear proyecto, crear diagrama, **tres** actualizaciones
  y leer el diagrama). 3169 × 10 = 31 690. En la lista aparecen solo 8 etiquetas porque
  `PUT updateDiagram -> 200` se repite tres veces con el mismo nombre y k6 lo agrupa.
- **`checks_succeeded = 100 %`:** todas las respuestas tuvieron el estado esperado (200/201) y el
  health devolvió `"status":"UP"`. En particular, no apareció ningún `409`: el control de
  `expectedVersion` funcionó correctamente incluso con 50 VUs escribiendo a la vez.
- **`http_reqs = 31690` a `175.55 peticiones/s`:** es el promedio de toda la corrida, incluyendo
  las fases de subida y bajada; el pico durante la fase de 50 VUs es mayor.
- **`http_req_duration`:** `med=9.91 ms`, `avg=95.35 ms`, `p(90)=267.35 ms`, `p(95)=478.71 ms`.
  La mayoría de las peticiones es muy rápida; la cola es más lenta. El `max=8.76 s` es un valor
  atípico dentro del 5 % más lento: no rompe el umbral (que se evalúa sobre p95), pero conviene
  investigarlo si se repite.
- **`iteration_duration`:** `p(95)=2.76 s` por vuelta completa. Incluye las 10 peticiones, las
  tres actualizaciones del documento JSONB y la pausa de 0,2 s por iteración; no es latencia de una
  sola petición.
- **`vus_max = 50`:** se alcanzó efectivamente el pico previsto; `vus = 1` es el valor al cerrar.
- **`data_received = 77 MB` / `data_sent = 54 MB`:** volumen de documentos con 10 nodos enviados y
  devueltos en cada actualización. Es tráfico esperado, no un error.

## 3. Qué demuestra y qué no

**Demuestra, en este entorno local:**

- Que el flujo REST autenticado soportó 3 minutos de carga con un pico de 50 VUs sin errores.
- Que los tres umbrales definidos en `load-tests/diagramlab-load.js` se cumplieron.
- Que registro, login, CSRF, creación y actualización con control de versión respondieron con los
  estados esperados bajo concurrencia.

**No demuestra:**

- **Capacidad en GCP ni en producción:** API, base de datos y k6 estaban en el mismo equipo, sin
  red pública, TLS, nginx ni balanceador. El procedimiento para repetirlo allí está en
  `docs/DESPLIEGUE_GCP.md` y sigue **sin ejecutar**.
- **Rendimiento del frontend:** k6 no renderiza React ni mide la interacción del navegador; eso lo
  cubre la suite E2E de Playwright.
- **Límite de compartidos ni carga WebSocket:** `/api/v1/shared/**` se excluye a propósito (su
  sonda es `load-tests/rate-limit.js`) y el chequeo STOMP solo valida el handshake, no concurrencia
  de mensajería.
- **Un SLA ni un resultado de CI:** `p(95) < 2 s` es una meta interna del proyecto, y los jobs de
  CI sobre el commit candidato siguen pendientes. La ejecución fue manual.

## 4. Reproducción

Con la API arriba y el health en verde:

```bash
curl -fsS http://localhost:8081/actuator/health
k6 run load-tests/diagramlab-load.js
```

Antes de repetirlo contra un entorno compartido, avisa al responsable: la prueba crea datos reales
y puede afectar a otros usuarios. La configuración completa (variables, modo smoke y umbrales) está
en `docs/PRUEBAS_CARGA.md`, y el estado de las puertas de release en
`docs/CHECKLIST_RELEASE.md`.
