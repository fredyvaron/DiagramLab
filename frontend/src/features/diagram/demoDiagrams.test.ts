import { describe, expect, it } from "vitest"

import { createDemoDiagram } from "@/features/diagram/demoDiagrams"
import { parseDiagramForImport, serializeDiagram } from "@/features/diagram/serialization"
import type { DiagramEngineType } from "@/features/diagram/types"
import { validateDiagram } from "@/features/diagram/validation"

const ENGINES: DiagramEngineType[] = [
  "SOFTWARE_ARCHITECTURE",
  "UML_CLASS",
  "MIND_MAP",
  "GENERIC",
  "CLOUD_INFRASTRUCTURE",
  "DATABASE_ERD",
]

describe("demo diagrams", () => {
  it.each(ENGINES)("creates a valid example for %s", (engine) => {
    const demo = createDemoDiagram(engine, "POSTGRESQL")

    expect(demo.nodes.length).toBeGreaterThan(0)
    expect(demo.edges.length).toBeGreaterThan(0)
    expect(demo.viewport).toEqual({ x: 0, y: 0, zoom: 1 })
    expect(validateDiagram(demo, engine)).toEqual([])
  })

  it.each(ENGINES)("survives export and strict import for %s", (engine) => {
    const demo = createDemoDiagram(engine, "POSTGRESQL")
    const document = serializeDiagram("demo", engine, "Diagrama de ejemplo", demo)

    const result = parseDiagramForImport(JSON.stringify(document))

    expect(result.errors).toEqual([])
    expect(result.document?.snapshot.nodes).toHaveLength(demo.nodes.length)
    expect(result.document?.snapshot.edges).toHaveLength(demo.edges.length)
  })

  it("generates fresh identifiers on every call", () => {
    const first = createDemoDiagram("SOFTWARE_ARCHITECTURE")
    const second = createDemoDiagram("SOFTWARE_ARCHITECTURE")

    const firstIds = new Set([...first.nodes, ...first.edges].map((item) => item.id))
    const secondIds = [...second.nodes, ...second.edges].map((item) => item.id)

    expect([...firstIds].every((id) => !secondIds.includes(id))).toBe(true)
  })

  it("uses the selected ERD engine", () => {
    const demo = createDemoDiagram("DATABASE_ERD", "MYSQL")

    expect(demo.nodes.every((node) => node.data.erd?.engine === "MYSQL")).toBe(true)
    expect(validateDiagram(demo, "DATABASE_ERD")).toEqual([])
  })
})
