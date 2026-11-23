import { describe, expect, it } from "vitest"

import {
  calculateCaptureBounds,
  decodeSvgDataUri,
  resolveBackgroundColor,
  type CaptureRect,
} from "@/features/diagram/canvasCapture"

function rect(id: string, x: number, y: number, width: number, height: number): CaptureRect {
  return { id, x, y, width, height }
}

describe("calculateCaptureBounds", () => {
  it("returns a safe default frame for an empty canvas", () => {
    expect(calculateCaptureBounds([])).toEqual({
      x: -48,
      y: -48,
      width: 640,
      height: 420,
    })
  })

  it("wraps every node with the configured padding", () => {
    const bounds = calculateCaptureBounds(
      [rect("a", 100, 80, 220, 96), rect("b", 620, 310, 180, 120)],
      40,
    )

    expect(bounds).toEqual({
      x: 60,
      y: 40,
      width: Math.ceil(620 + 180 - 100 + 80),
      height: Math.ceil(310 + 120 - 80 + 80),
    })
  })

  it("enforces a minimum size without shifting the top-left corner", () => {
    const bounds = calculateCaptureBounds([rect("a", 10, 20, 30, 40)])

    expect(bounds.x).toBe(-38)
    expect(bounds.y).toBe(-28)
    expect(bounds.width).toBe(640)
    expect(bounds.height).toBe(420)
  })

  it("ignores nodes with non-finite coordinates", () => {
    const bounds = calculateCaptureBounds([
      rect("invalid", Number.NaN, 0, 100, 100),
      rect("valid", 200, 200, 100, 100),
    ])

    expect(bounds.x).toBe(152)
    expect(bounds.y).toBe(152)
  })
})

describe("resolveBackgroundColor", () => {
  it("keeps SVG transparent by default so no gray rectangle is embedded", () => {
    expect(resolveBackgroundColor("transparent")).toBeUndefined()
  })

  it("still offers white and canvas backgrounds for users who want them", () => {
    expect(resolveBackgroundColor("white")).toBe("#ffffff")
    expect(resolveBackgroundColor("canvas")).toBe("#f8fafc")
  })
})

describe("decodeSvgDataUri", () => {
  it("turns the html-to-image data URI back into SVG markup", () => {
    const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg width="10"><rect /></svg>')}`
    expect(decodeSvgDataUri(dataUri)).toBe('<svg width="10"><rect /></svg>')
  })

  it("leaves values that are not SVG data URIs untouched", () => {
    expect(decodeSvgDataUri("<svg />")).toBe("<svg />")
  })
})
