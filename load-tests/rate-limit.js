import http from 'k6/http'
import { check, sleep } from 'k6'

import {
  API,
  apiRequest,
  bootstrapSession,
  createProjectAndDiagram,
  healthCheck,
  uniqueEmail,
} from './common.js'

/**
 * Verifica el límite por IP de /api/v1/shared/** (DT-15).
 * Ejecutar contra una API recién arrancada y con el default de producción (60/60s):
 *   k6 run load-tests/rate-limit.js
 * Si el entorno tiene otro límite, informarlo con DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS.
 */
export const options = {
  scenarios: {
    rateLimitProbe: {
      executor: 'per-vu-iterations',
      vus: 1,
      iterations: 1,
      maxDuration: '3m',
    },
  },
}

const CONFIGURED_LIMIT = Number(__ENV.DIAGRAMLAB_SHARE_RATE_LIMIT_MAX_REQUESTS || 60)

export function setup() {
  healthCheck()
  const token = bootstrapSession(uniqueEmail('ratelimit'))
  if (!token) throw new Error('No se pudo iniciar sesión para crear el enlace compartido')

  const fixture = createProjectAndDiagram('Diagrama rate limit', 0)
  if (!fixture) throw new Error('No se pudo crear el diagrama para la sonda')

  const share = apiRequest('POST', `/diagrams/${fixture.diagramId}/shares`, {
    role: 'VIEWER',
    expiresAt: null,
  }, 201, 'createShare')
  if (share.status !== 201) throw new Error('No se pudo crear el enlace compartido')

  return { token: JSON.parse(share.body).token }
}

export default function rateLimitProbe(data) {
  const requests = CONFIGURED_LIMIT + 5
  let accepted = 0
  let limited = 0
  let retryAfterSeen = false

  for (let i = 0; i < requests; i += 1) {
    const response = http.get(`${API}/shared/${encodeURIComponent(data.token)}/role`, {
      tags: { endpoint: 'sharedRoleProbe' },
    })
    if (response.status === 200) accepted += 1
    if (response.status === 429) {
      limited += 1
      if (response.headers['Retry-After']) retryAfterSeen = true
    }
    sleep(0.02)
  }

  const limitLabel = `no se aceptan mas de ${CONFIGURED_LIMIT} peticiones por ventana`
  check(null, {
    'antes del limite hay respuestas 200': () => accepted > 0,
    'al superar el limite aparece 429': () => limited > 0,
    'el 429 incluye Retry-After': () => limited === 0 || retryAfterSeen,
    [limitLabel]: () => accepted <= CONFIGURED_LIMIT + 1,
  })

  console.log(`rate limit: aceptadas=${accepted} bloqueadas=${limited} configurado=${CONFIGURED_LIMIT}`)
}
