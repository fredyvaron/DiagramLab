/** Coordenadas del viewport de React Flow, en píxeles del lienzo (zoom incluido). */
export interface CursorViewport {
  x: number
  y: number
  zoom: number
}

/** Bounds del elemento contenedor del lienzo, tal como los devuelve getBoundingClientRect(). */
export interface CursorBounds {
  left: number
  top: number
}

export interface CursorPoint {
  x: number
  y: number
}

const DEFAULT_MAX_AGE_MS = 15_000
const MAX_FUTURE_SKEW_MS = 5_000

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function safeZoom(zoom: number): number {
  const value = finiteOr(zoom, 1)
  return value > 0 ? value : 1
}

/**
 * Convierte coordenadas de puntero (viewport del navegador) a coordenadas de flujo.
 * Un zoom no válido se trata como 1 para no dividir por cero ni propagar NaN.
 */
export function clientToFlow(
  clientX: number,
  clientY: number,
  bounds: CursorBounds,
  viewport: CursorViewport,
): CursorPoint {
  const zoom = safeZoom(viewport.zoom)
  const left = finiteOr(bounds.left, 0)
  const top = finiteOr(bounds.top, 0)
  const offsetX = finiteOr(viewport.x, 0)
  const offsetY = finiteOr(viewport.y, 0)

  return {
    x: (finiteOr(clientX, left) - left - offsetX) / zoom,
    y: (finiteOr(clientY, top) - top - offsetY) / zoom,
  }
}

/** Convierte coordenadas de flujo a coordenadas de pantalla relativas al lienzo. */
export function flowToScreen(flowX: number, flowY: number, viewport: CursorViewport): CursorPoint {
  const zoom = safeZoom(viewport.zoom)
  return {
    x: finiteOr(flowX, 0) * zoom + finiteOr(viewport.x, 0),
    y: finiteOr(flowY, 0) * zoom + finiteOr(viewport.y, 0),
  }
}

/**
 * Un cursor solo se muestra si su marca de tiempo es reciente.
 * Se ignoran valores no finitos, muy antiguos y del futuro (más de 5s de desfase).
 */
export function isFreshCursor(
  timestamp: number,
  now: number = Date.now(),
  maxAgeMs: number = DEFAULT_MAX_AGE_MS,
): boolean {
  if (!Number.isFinite(timestamp) || !Number.isFinite(now)) return false
  const ageLimit = Number.isFinite(maxAgeMs) ? Math.max(0, maxAgeMs) : DEFAULT_MAX_AGE_MS
  const age = now - timestamp
  return age >= -MAX_FUTURE_SKEW_MS && age <= ageLimit
}
