import { describe, expect, it } from "vitest"

import {
  clientToFlow,
  flowToScreen,
  isFreshCursor,
  type CursorViewport,
} from "@/features/diagram/collab/cursorCoordinates"

describe("clientToFlow", () => {
  it("deshace el desplazamiento del viewport y aplica el zoom 2", () => {
    const viewport: CursorViewport = { x: 80, y: 40, zoom: 2 }

    expect(clientToFlow(380, 240, { left: 100, top: 50 }, viewport)).toEqual({ x: 100, y: 75 })
  })

  it("conserva las coordenadas con zoom 1 y viewport sin desplazar", () => {
    expect(clientToFlow(320, 180, { left: 20, top: 40 }, { x: 0, y: 0, zoom: 1 })).toEqual({
      x: 300,
      y: 140,
    })
  })

  it("usa un fallback seguro cuando el zoom no es positivo", () => {
    expect(clientToFlow(120, 90, { left: 20, top: 10 }, { x: 10, y: 5, zoom: 0 })).toEqual({
      x: 90,
      y: 75,
    })
    expect(clientToFlow(120, 90, { left: 20, top: 10 }, { x: 10, y: 5, zoom: Number.NaN })).toEqual({
      x: 90,
      y: 75,
    })
  })
})

describe("flowToScreen", () => {
  it("aplica zoom y desplazamiento", () => {
    expect(flowToScreen(100, 75, { x: 80, y: 40, zoom: 2 })).toEqual({ x: 280, y: 190 })
  })

  it("es la inversa de clientToFlow con el mismo viewport", () => {
    const viewport: CursorViewport = { x: -40, y: 25, zoom: 1.5 }
    const point = flowToScreen(60, -30, viewport)

    expect(clientToFlow(point.x, point.y, { left: 0, top: 0 }, viewport)).toEqual({ x: 60, y: -30 })
  })
})

describe("isFreshCursor", () => {
  const now = 1_700_000_000_000

  it("acepta marcas de tiempo recientes", () => {
    expect(isFreshCursor(now - 2_000, now)).toBe(true)
    expect(isFreshCursor(now, now)).toBe(true)
  })

  it("rechaza marcas antiguas según maxAgeMs", () => {
    expect(isFreshCursor(now - 16_000, now)).toBe(false)
    expect(isFreshCursor(now - 2_000, now, 1_000)).toBe(false)
  })

  it("rechaza marcas del futuro con más de 5 segundos de desfase", () => {
    expect(isFreshCursor(now + 4_000, now)).toBe(true)
    expect(isFreshCursor(now + 6_000, now)).toBe(false)
  })

  it("rechaza marcas no finitas", () => {
    expect(isFreshCursor(Number.NaN, now)).toBe(false)
    expect(isFreshCursor(Number.POSITIVE_INFINITY, now)).toBe(false)
  })
})
