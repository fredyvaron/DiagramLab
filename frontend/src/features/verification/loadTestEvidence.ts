/**
 * Evidencia de la prueba de estrés REST ejecutada con k6 el 2026-11-28.
 * Los valores son los de `docs/EVIDENCIA_PRUEBA_ESTRES.md`; este módulo es la
 * única fuente de datos de la vista «Verificación de carga».
 */

export interface LoadTestThreshold {
  name: string
  criterion: string
  result: string
}

export interface LoadTestEvidence {
  command: string
  executedAt: string
  scope: string
  tool: string
  duration: string
  maxVus: number
  iterations: number
  requests: number
  checksPassed: number
  checksTotal: number
  p95Ms: number
  p95LimitMs: number
  failureRate: number
  throughputPerSecond: number
  thresholds: LoadTestThreshold[]
  output: string
}

export const loadTestEvidence: LoadTestEvidence = {
  command: "k6 run load-tests/diagramlab-load.js",
  executedAt: "28 nov 2026",
  scope: "Local · API dev + PostgreSQL 16",
  tool: "k6 v2.4.0",
  duration: "3 min",
  maxVus: 50,
  iterations: 3169,
  requests: 31690,
  checksPassed: 31690,
  checksTotal: 31690,
  p95Ms: 478.71,
  p95LimitMs: 2000,
  failureRate: 0,
  throughputPerSecond: 175.55,
  thresholds: [
    { name: "checks", criterion: "> 95 %", result: "100 %" },
    { name: "http_req_duration", criterion: "p(95) < 2000 ms", result: "478.71 ms" },
    { name: "http_req_failed", criterion: "< 5 %", result: "0 %" },
  ],
  output: String.raw`k6 run load-tests/diagramlab-load.js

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
authenticatedRest ✓ [======================================] 00/50 VUs  3m0s`,
}

export function formatMetric(value: number): string {
  return new Intl.NumberFormat("es-ES").format(value)
}
