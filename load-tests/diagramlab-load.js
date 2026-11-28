import { sleep } from 'k6'

import {
  apiRequest,
  bootstrapSession,
  createProjectAndDiagram,
  healthCheck,
  uniqueEmail,
  updateDiagram,
} from './common.js'

/**
 * Prueba de carga/estrés del flujo REST autenticado.
 * No incluye /api/v1/shared/** a propósito: ese prefijo tiene un límite por IP que
 * dominaría los resultados. Su comprobación está en rate-limit.js.
 *
 * Uso:
 *   k6 run load-tests/diagramlab-load.js
 *   DIAGRAMLAB_LOAD_SMOKE=true DIAGRAMLAB_UPDATES_PER_ITERATION=1 k6 run load-tests/diagramlab-load.js
 *
 * El modo smoke solo cambia los stages; mantiene los mismos umbrales.
 */
const SMOKE = __ENV.DIAGRAMLAB_LOAD_SMOKE === 'true'
const STAGES = SMOKE
  ? [{ duration: '5s', target: 1 }, { duration: '5s', target: 2 }]
  : [
      { duration: '30s', target: 5 },   // baseline
      { duration: '1m', target: 20 },   // carga sostenida
      { duration: '1m', target: 50 },   // estrés
      { duration: '30s', target: 0 },   // recuperación
    ]

export const options = {
  scenarios: {
    authenticatedRest: {
      executor: 'ramping-vus',
      exec: 'authenticatedRest',
      startVUs: 1,
      stages: STAGES,
      gracefulRampDown: SMOKE ? '5s' : '15s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.95'],
    http_req_duration: ['p(95)<2000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'max'],
}

const THINK_SECONDS = Number(__ENV.DIAGRAMLAB_THINK_SECONDS || 0.2)
const UPDATES_PER_ITERATION = Number(__ENV.DIAGRAMLAB_UPDATES_PER_ITERATION || 3)
const NODE_COUNT = Number(__ENV.DIAGRAMLAB_NODES || 10)

export function authenticatedRest() {
  healthCheck()

  const email = uniqueEmail('load')
  const token = bootstrapSession(email)
  if (!token) return

  const name = `Diagrama de carga ${__VU}-${__ITER}`
  const fixture = createProjectAndDiagram(name, NODE_COUNT)
  if (!fixture) return

  let version = fixture.version
  for (let i = 1; i <= UPDATES_PER_ITERATION; i += 1) {
    const nextVersion = updateDiagram(fixture.diagramId, `${name} v${i}`, version, NODE_COUNT)
    if (nextVersion === null) return
    version = nextVersion
  }

  apiRequest('GET', `/diagrams/${fixture.diagramId}`, undefined, 200, 'getDiagram')
  sleep(THINK_SECONDS)
}
