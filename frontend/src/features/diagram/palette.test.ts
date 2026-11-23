import { describe, expect, it } from "vitest"

import {
  filterPaletteCategories,
  findFreeCenterPosition,
  getEffectiveExpanded,
  getPaletteCategoriesForEngine,
  matchesPaletteItem,
  normalizeSearch,
  toggleCategory,
  type PaletteCategory,
} from "@/features/diagram/palette"
import type { DiagramEngineType } from "@/features/diagram/types"

describe("findFreeCenterPosition", () => {
  it("uses the center when the canvas is empty", () => {
    expect(findFreeCenterPosition({ x: 100, y: 100 }, [])).toEqual({ x: 100, y: 100 })
  })

  it("shifts successive click-added nodes instead of stacking them", () => {
    const first = findFreeCenterPosition({ x: 100, y: 100 }, [])
    const second = findFreeCenterPosition({ x: 100, y: 100 }, [{ position: first }])
    const third = findFreeCenterPosition({ x: 100, y: 100 }, [
      { position: first },
      { position: second },
    ])

    expect(second).not.toEqual(first)
    expect(third).not.toEqual(second)
    expect(third).not.toEqual(first)
  })

  it("ignores distant nodes", () => {
    expect(findFreeCenterPosition({ x: 100, y: 100 }, [{ position: { x: 900, y: 900 } }])).toEqual({
      x: 100,
      y: 100,
    })
  })
})

describe("palette categories", () => {
  it.each<[DiagramEngineType, string]>([
    ["SOFTWARE_ARCHITECTURE", "microservice"],
    ["UML_CLASS", "class"],
    ["MIND_MAP", "centralTopic"],
    ["GENERIC", "generic"],
    ["DATABASE_ERD", "erdTable"],
  ])("groups every legacy engine (%s)", (engine, expectedItem) => {
    const categories = getPaletteCategoriesForEngine(engine)
    const ids = categories.flatMap((category) => category.items.map((item) => item.id))

    expect(categories.length).toBeGreaterThan(0)
    expect(ids).toContain(expectedItem)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("normalizes accents and searches by item, service, provider or category", () => {
    expect(normalizeSearch("  Clásificación  ")).toBe("clasificacion")
    const item = {
      id: "ec2",
      label: "EC2",
      description: "Instancia de cómputo",
      keywords: ["ec2", "Instancia de cómputo", "AWS", "Compute"],
    }

    expect(matchesPaletteItem(item, "computo")).toBe(true)
    expect(matchesPaletteItem(item, "aws")).toBe(true)
    expect(matchesPaletteItem(item, "compute")).toBe(true)
    expect(matchesPaletteItem(item, "lambda")).toBe(false)
  })

  it("filters categories while keeping their identity", () => {
    const categories = getPaletteCategoriesForEngine("SOFTWARE_ARCHITECTURE")
    const filtered = filterPaletteCategories(categories, "microservice")

    expect(filtered.length).toBeGreaterThan(0)
    expect(filtered[0].id).toBe(categories[0].id)
    expect(filtered.every((category) => category.items.every((item) => matchesPaletteItem(item, "microservice")))).toBe(
      true,
    )
    expect(filterPaletteCategories(categories, "no-existe")).toEqual([])
  })
})

describe("accordion expansion", () => {
  const categories: PaletteCategory[] = [
    { id: "aws:compute", name: "Compute", items: [] },
    { id: "aws:storage", name: "Storage", items: [] },
  ]

  it("starts collapsed and toggles categories independently", () => {
    let expanded = new Set<string>()
    expect(getEffectiveExpanded(expanded, categories, false).size).toBe(0)

    expanded = toggleCategory(expanded, "aws:compute")
    expect(expanded.has("aws:compute")).toBe(true)
    expect(expanded.has("aws:storage")).toBe(false)

    expanded = toggleCategory(expanded, "aws:storage")
    expect(expanded.size).toBe(2)

    expanded = toggleCategory(expanded, "aws:compute")
    expect(expanded.has("aws:compute")).toBe(false)
    expect(expanded.has("aws:storage")).toBe(true)
  })

  it("expands search matches temporarily and restores the previous state when cleared", () => {
    const stored = new Set<string>(["aws:compute"])
    const visible = [categories[1]]

    const searching = getEffectiveExpanded(stored, visible, true)
    expect(searching.has("aws:storage")).toBe(true)
    expect(searching.has("aws:compute")).toBe(true)
    expect(stored.has("aws:storage")).toBe(false)

    const restored = getEffectiveExpanded(stored, visible, false)
    expect([...restored]).toEqual(["aws:compute"])
  })
})
