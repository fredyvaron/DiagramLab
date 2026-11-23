import { describe, expect, it } from "vitest"

import { createEdge, createNode } from "@/features/diagram/factories"
import { toSafeFileName } from "@/features/diagram/exportFiles"
import {
  createEmptyDiagramDocument,
  parseDiagramForImport,
  serializeDiagram,
  stringifyDiagram,
} from "@/features/diagram/serialization"
import type { DiagramEngineType } from "@/features/diagram/types"

const ENGINES: DiagramEngineType[] = [
  "SOFTWARE_ARCHITECTURE",
  "CLOUD_INFRASTRUCTURE",
  "UML_CLASS",
  "MIND_MAP",
  "GENERIC",
  "DATABASE_ERD",
]

describe("empty diagram documents", () => {
  it.each(ENGINES)("creates an empty, complete document for %s", (engine) => {
    const document = createEmptyDiagramDocument("diagram-1", engine, "Nuevo diagrama")

    expect(document.version).toBe(1)
    expect(document.schemaVersion).toBeGreaterThanOrEqual(1)
    expect(document.id).toBe("diagram-1")
    expect(document.name).toBe("Nuevo diagrama")
    expect(document.engine).toBe(engine)
    expect(document.createdAt).toBe(document.updatedAt)
    expect(document.savedAt).toBe(document.createdAt)
    expect(document.snapshot.nodes).toEqual([])
    expect(document.snapshot.edges).toEqual([])
    expect(document.snapshot.viewport).toEqual({ x: 0, y: 0, zoom: 1 })
  })

  it("keeps ERD engine metadata", () => {
    const document = createEmptyDiagramDocument("erd-1", "DATABASE_ERD", "ERD", {
      erdEngine: "POSTGRESQL",
    })
    expect(document.metadata?.erdEngine).toBe("POSTGRESQL")
  })
})

describe("strict import", () => {
  function validDocument() {
    const first = createNode("microservice", { x: 120, y: 240 })
    const second = createNode("database", { x: 480, y: -40 })
    const snapshot = {
      nodes: [first, second],
      edges: [createEdge({ source: first.id, target: second.id }, "flow")],
      viewport: { x: 10, y: 20, zoom: 1.5 },
    }
    return serializeDiagram("diagram-2", "SOFTWARE_ARCHITECTURE", "Importado", snapshot)
  }

  it("accepts a valid document preserving ids, positions and viewport", () => {
    const original = validDocument()
    const result = parseDiagramForImport(stringifyDiagram(original))

    expect(result.errors).toEqual([])
    expect(result.document?.snapshot.nodes.map((node) => node.position)).toEqual([
      { x: 120, y: 240 },
      { x: 480, y: -40 },
    ])
    expect(result.document?.snapshot.edges).toHaveLength(1)
    expect(result.document?.snapshot.viewport).toEqual({ x: 10, y: 20, zoom: 1.5 })
  })

  it("rejects duplicate ids", () => {
    const raw = JSON.stringify({
      version: 1,
      id: "d",
      name: "x",
      engine: "SOFTWARE_ARCHITECTURE",
      snapshot: { nodes: [{ id: "dup" }], edges: [{ id: "dup" }], viewport: { x: 0, y: 0, zoom: 1 } },
    })
    expect(parseDiagramForImport(raw).errors.join(" ")).toMatch(/duplicado/i)
  })

  it("rejects nodes with invalid positions and edges pointing to missing nodes", () => {
    const base = validDocument()
    const invalidPosition = JSON.parse(JSON.stringify(base)) as typeof base
    invalidPosition.snapshot.nodes[0].position = { x: Number.NaN, y: 0 }
    expect(parseDiagramForImport(JSON.stringify(invalidPosition)).errors.join(" ")).toMatch(
      /posición inválida/,
    )

    const dangling = JSON.parse(JSON.stringify(base)) as typeof base
    dangling.snapshot.edges[0].source = "missing-node"
    expect(parseDiagramForImport(JSON.stringify(dangling)).errors.join(" ")).toMatch(
      /nodo inexistente/,
    )
  })

  it("rejects an invalid viewport", () => {
    const base = validDocument()
    base.snapshot.viewport = { x: 0, y: 0, zoom: 0 }
    expect(parseDiagramForImport(stringifyDiagram(base)).errors.join(" ")).toMatch(/viewport/)
  })

  it("rejects invalid JSON and missing envelope fields", () => {
    expect(parseDiagramForImport("no json").errors[0]).toMatch(/JSON válido/)
    expect(parseDiagramForImport("{}").errors.length).toBeGreaterThan(0)
  })
})

describe("export file names", () => {
  it("sanitizes names and keeps the requested extension", () => {
    expect(toSafeFileName("Mi diagrama/ERD: v1.0", "json")).toBe("Mi-diagramaERD-v1.json")
    expect(toSafeFileName("   ", "png")).toBe("diagrama.png")
    expect(toSafeFileName("arquitectura.svg", "svg")).toBe("arquitectura.svg")
  })
})
