import http from 'k6/http'
import { check } from 'k6'

/** Helpers compartidos por los scripts de carga. Se ejecutan dentro de cada VU de k6. */

export const ORIGIN = (__ENV.DIAGRAMLAB_API_URL || 'http://localhost:8081').replace(/\/+$/, '')
export const API = `${ORIGIN}/api/v1`
const PASSWORD = __ENV.DIAGRAMLAB_LOAD_PASSWORD || 'LoadTest!2026'
const DEFAULT_DOCUMENT_NODES = 10

// Cada VU de k6 tiene su propia copia de este módulo y, por tanto, su propia sesión.
let csrfToken = null

/**
 * `setup()` de k6 no define `__ITER` (y `__VU` puede ser 0), así que los IDs no
 * pueden depender de esas variables sin comprobarlas antes.
 */
export function runId() {
  const vu = typeof __VU === 'number' ? __VU : 0
  const iter = typeof __ITER === 'number' ? __ITER : 0
  const random = Math.floor(Math.random() * 1_000_000_000).toString(36)
  return `${vu}-${iter}-${Date.now()}-${random}`
}

export function uniqueEmail(prefix) {
  return `${prefix}-${runId()}@example.test`
}

/** `endpoint` se usa como tag de k6 para separar latencias por operación. */
export function apiRequest(method, path, body, expectedStatus, endpoint) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (csrfToken && method !== 'GET' && method !== 'HEAD') {
    headers['X-XSRF-TOKEN'] = csrfToken
  }

  const response = http.request(method, `${API}${path}`, body === undefined ? null : JSON.stringify(body), {
    headers,
    tags: { endpoint: endpoint || path },
  })

  const label = `${method} ${endpoint || path} -> ${expectedStatus}`
  check(response, { [label]: (res) => res.status === expectedStatus })
  if (response.status !== expectedStatus) {
    console.warn(`${label} falló: status=${response.status} body=${String(response.body || '').slice(0, 200)}`)
  }
  return response
}

export function healthCheck() {
  const response = http.get(`${ORIGIN}/actuator/health`, { tags: { endpoint: 'health' } })
  check(response, {
    'health 200 y UP': (res) => res.status === 200 && String(res.body || '').includes('"status":"UP"'),
  })
  return response
}

/** Registro + login + CSRF. Devuelve el token o null si algún paso falló. */
export function bootstrapSession(email) {
  const created = apiRequest('POST', '/users', {
    name: 'Usuario de carga',
    email,
    password: PASSWORD,
  }, 201, 'register')
  if (created.status !== 201) return null

  const loggedIn = apiRequest('POST', '/auth/login', { email, password: PASSWORD }, 200, 'login')
  if (loggedIn.status !== 200) return null

  const csrf = apiRequest('GET', '/auth/csrf', undefined, 200, 'csrf')
  if (csrf.status !== 200) return null

  try {
    csrfToken = JSON.parse(csrf.body).token
    return csrfToken
  } catch {
    console.warn('La respuesta de /auth/csrf no contiene un token JSON válido')
    return null
  }
}

/**
 * Documento aceptado por DiagramContentValidator: raíz con `nodes`, `edges` y viewport.
 * El número de nodos es configurable para variar el tamaño del payload.
 */
export function buildDocument(id, name, nodeCount = DEFAULT_DOCUMENT_NODES) {
  const now = new Date().toISOString()
  const nodes = []
  const edges = []

  for (let i = 0; i < nodeCount; i += 1) {
    nodes.push({
      id: `${id}-n${i}`,
      type: 'service',
      position: { x: i * 140, y: (i % 5) * 90 },
      data: { label: `Nodo ${i}` },
    })
    if (i > 0) {
      edges.push({
        id: `${id}-e${i}`,
        source: `${id}-n${i - 1}`,
        target: `${id}-n${i}`,
        type: 'relation',
      })
    }
  }

  return JSON.stringify({
    version: 1,
    schemaVersion: 2,
    id,
    engine: 'SOFTWARE_ARCHITECTURE',
    name,
    createdAt: now,
    savedAt: now,
    updatedAt: now,
    snapshot: { nodes, edges, viewport: { x: 0, y: 0, zoom: 1 } },
  })
}

/** Crea un proyecto y un diagrama. Devuelve `{ projectId, diagramId, version }` o null. */
export function createProjectAndDiagram(name, nodeCount = DEFAULT_DOCUMENT_NODES) {
  const project = apiRequest('POST', '/projects', {
    name: `${name} (proyecto)`,
    description: 'Creado por la prueba de carga de DiagramLab',
  }, 201, 'createProject')
  if (project.status !== 201) return null

  const diagramId = `load-${runId()}`
  const diagram = apiRequest('POST', '/diagrams', {
    name,
    type: 'SOFTWARE_ARCHITECTURE',
    projectId: JSON.parse(project.body).id,
    content: buildDocument(diagramId, name, nodeCount),
    schemaVersion: 2,
  }, 201, 'createDiagram')
  if (diagram.status !== 201) return null

  const parsed = JSON.parse(diagram.body)
  return { projectId: parsed.projectId, diagramId: parsed.id, version: parsed.version }
}

/** Actualiza con expectedVersion y devuelve la nueva versión, o null si falló. */
export function updateDiagram(diagramId, name, expectedVersion, nodeCount = DEFAULT_DOCUMENT_NODES) {
  const response = apiRequest('PUT', `/diagrams/${diagramId}`, {
    name,
    type: 'SOFTWARE_ARCHITECTURE',
    content: buildDocument(diagramId, name, nodeCount),
    schemaVersion: 2,
    expectedVersion,
  }, 200, 'updateDiagram')

  if (response.status !== 200) return null
  return JSON.parse(response.body).version
}
