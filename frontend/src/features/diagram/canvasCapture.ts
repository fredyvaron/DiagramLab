import { toBlob, toSvg } from "html-to-image"

type CaptureOptions = NonNullable<Parameters<typeof toSvg>[1]>

const CANVAS_SELECTOR = "[data-diagram-canvas] .react-flow__viewport"
const NODE_SELECTOR = ".react-flow__node"
const CAPTURE_PADDING = 48
const MIN_CAPTURE_WIDTH = 640
const MIN_CAPTURE_HEIGHT = 420

/** Background applied to the exported image; SVG defaults to transparent so it stays reusable. */
export type ExportBackground = "transparent" | "white" | "canvas"

const BACKGROUND_COLORS: Record<ExportBackground, string | undefined> = {
  transparent: undefined,
  white: "#ffffff",
  canvas: "#f8fafc",
}

/** Pure mapping so export backgrounds can be asserted without a browser. */
export function resolveBackgroundColor(background: ExportBackground): string | undefined {
  return BACKGROUND_COLORS[background]
}

export interface CaptureRect {
  id: string
  x: number
  y: number
  width: number
  height: number
}

export interface CaptureBounds {
  x: number
  y: number
  width: number
  height: number
}

/** Pure bounds calculation so the export framing can be unit tested without a DOM. */
export function calculateCaptureBounds(rects: CaptureRect[], padding = CAPTURE_PADDING): CaptureBounds {
  const empty = {
    x: -padding,
    y: -padding,
    width: MIN_CAPTURE_WIDTH,
    height: MIN_CAPTURE_HEIGHT,
  }

  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  for (const rect of rects) {
    if (!Number.isFinite(rect.x) || !Number.isFinite(rect.y)) continue
    minX = Math.min(minX, rect.x)
    minY = Math.min(minY, rect.y)
    maxX = Math.max(maxX, rect.x + Math.max(0, rect.width))
    maxY = Math.max(maxY, rect.y + Math.max(0, rect.height))
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return empty

  return {
    x: minX - padding,
    y: minY - padding,
    width: Math.ceil(Math.max(MIN_CAPTURE_WIDTH, maxX - minX + padding * 2)),
    height: Math.ceil(Math.max(MIN_CAPTURE_HEIGHT, maxY - minY + padding * 2)),
  }
}

function readTranslate(transform: string): { x: number; y: number } | null {
  const match = transform.match(/translate\(\s*(-?[\d.]+)px\s*,\s*(-?[\d.]+)px\s*\)/)
  if (match) {
    const x = Number(match[1])
    const y = Number(match[2])
    if (Number.isFinite(x) && Number.isFinite(y)) return { x, y }
  }
  if (!transform || transform === "none") return null
  try {
    const matrix = new DOMMatrix(transform)
    return { x: matrix.m41, y: matrix.m42 }
  } catch {
    // DOMMatrix is not available in every environment.
    return null
  }
}

function readScale(transform: string): number | null {
  const match = transform.match(/scale\(\s*([0-9.]+)\s*\)/)
  if (match) {
    const value = Number(match[1])
    if (Number.isFinite(value) && value > 0) return value
  }
  if (!transform || transform === "none") return null
  try {
    const matrix = new DOMMatrix(transform)
    if (Number.isFinite(matrix.a) && matrix.a > 0) return matrix.a
  } catch {
    // DOMMatrix is not available in every environment.
  }
  return null
}

/** React Flow stores the current zoom in the viewport's inline transform. */
export function readViewportZoom(viewport: HTMLElement): number {
  return readScale(viewport.style.transform) ?? 1
}

function readNodePosition(element: HTMLElement): { x: number; y: number } | null {
  const inline = readTranslate(element.style.transform)
  if (inline) return inline

  if (typeof window !== "undefined") {
    return readTranslate(window.getComputedStyle(element).transform)
  }
  return null
}

/**
 * Measures the rendered nodes. React Flow applies absolute flow coordinates in each node's
 * transform, which also covers child nodes inside cloud groups.
 */
export function collectNodeRects(viewport: HTMLElement, zoom: number): CaptureRect[] {
  return Array.from(viewport.querySelectorAll<HTMLElement>(NODE_SELECTOR)).flatMap((element) => {
    const id = element.dataset.id
    const position = id ? readNodePosition(element) : null
    if (!id || !position) return []

    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return []

    return [
      {
        id,
        x: position.x,
        y: position.y,
        width: rect.width / zoom,
        height: rect.height / zoom,
      },
    ]
  })
}

/**
 * EdgeMarkers lives outside the viewport, so its global arrow defs are not cloned with it.
 * Copying them into the viewport keeps every arrowhead visible in both PNG and SVG exports.
 */
function withGlobalMarkers(viewport: HTMLElement): () => void {
  const markers = Array.from(document.querySelectorAll<SVGDefsElement>("svg > defs"))
    .filter((defs) => !viewport.contains(defs))
    .flatMap((defs) => Array.from(defs.children))
    .filter((element) => element.id.startsWith("dl-"))

  let markerSvg: SVGSVGElement | null = null
  if (markers.length > 0) {
    const namespace = "http://www.w3.org/2000/svg"
    markerSvg = document.createElementNS(namespace, "svg")
    markerSvg.setAttribute("aria-hidden", "true")
    markerSvg.setAttribute("width", "0")
    markerSvg.setAttribute("height", "0")
    markerSvg.style.position = "absolute"
    markerSvg.style.overflow = "hidden"

    const defs = document.createElementNS(namespace, "defs")
    markers.forEach((marker) => defs.appendChild(marker.cloneNode(true)))
    markerSvg.appendChild(defs)
    viewport.appendChild(markerSvg)
  }

  return () => markerSvg?.remove()
}

/** Connection handles are editor affordances, not part of the exported diagram. */
function isCaptureNodeVisible(node: HTMLElement): boolean {
  return !node.classList?.contains("react-flow__handle")
}

/** html-to-image resolves to a URI-encoded SVG, not to raw markup. */
export function decodeSvgDataUri(dataUri: string): string {
  const comma = dataUri.indexOf(",")
  if (!dataUri.startsWith("data:image/svg+xml") || comma === -1) return dataUri
  try {
    return decodeURIComponent(dataUri.slice(comma + 1))
  } catch {
    return dataUri
  }
}

function getViewport(): HTMLElement {
  if (typeof document === "undefined") {
    throw new Error("La captura del lienzo solo está disponible en el navegador.")
  }
  const viewport = document.querySelector<HTMLElement>(CANVAS_SELECTOR)
  if (!viewport) {
    throw new Error("No se encontró el lienzo del diagrama.")
  }
  return viewport
}

function captureOptions(bounds: CaptureBounds, background: ExportBackground): CaptureOptions {
  return {
    width: bounds.width,
    height: bounds.height,
    backgroundColor: resolveBackgroundColor(background),
    skipFonts: true,
    filter: isCaptureNodeVisible,
    style: {
      width: `${bounds.width}px`,
      height: `${bounds.height}px`,
      transform: `translate(${-bounds.x}px, ${-bounds.y}px) scale(1)`,
      transformOrigin: "0 0",
    },
  }
}

/** Uses html-to-image's own data-URI pipeline, which keeps the canvas origin-clean. */
export async function captureDiagramPng(
  scale = 2,
  background: ExportBackground = "canvas",
): Promise<Blob> {
  const viewport = getViewport()
  const zoom = readViewportZoom(viewport)
  const bounds = calculateCaptureBounds(collectNodeRects(viewport, zoom))
  const restore = withGlobalMarkers(viewport)

  try {
    const blob = await toBlob(viewport, { ...captureOptions(bounds, background), pixelRatio: scale })
    if (!blob) throw new Error("No se pudo generar el PNG del diagrama.")
    return blob
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "SecurityError") {
      throw new Error("El navegador bloqueó la rasterización. Prueba a exportar en SVG.")
    }
    throw cause
  } finally {
    restore()
  }
}

/** Captures the live canvas as SVG markup, reframed to include the whole diagram. */
export async function captureDiagramSvg(background: ExportBackground = "transparent"): Promise<string> {
  const viewport = getViewport()
  const zoom = readViewportZoom(viewport)
  const bounds = calculateCaptureBounds(collectNodeRects(viewport, zoom))
  const restore = withGlobalMarkers(viewport)

  try {
    return decodeSvgDataUri(await toSvg(viewport, captureOptions(bounds, background)))
  } finally {
    restore()
  }
}
