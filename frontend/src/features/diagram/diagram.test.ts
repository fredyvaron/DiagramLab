import { describe, expect, it } from "vitest"

import { createEdge, createId, createNode, createSeedDiagram } from "@/features/diagram/factories"
import {
  canRedo,
  canUndo,
  createHistory,
  recordChange,
  redoHistory,
  undoHistory,
} from "@/features/diagram/history"
import { parseDiagram, serializeDiagram, stringifyDiagram } from "@/features/diagram/serialization"
import { validateConnection, validateDiagram } from "@/features/diagram/validation"

describe("factories", () => {
  it("creates unique node and edge ids", () => {
    const first = createNode("microservice", { x: 0, y: 0 })
    const second = createNode("microservice", { x: 100, y: 0 })
    const edge = createEdge({ source: first.id, target: second.id }, "flow")

    expect(first.id).not.toBe(second.id)
    expect(edge.id).not.toBe(first.id)
    expect(createId("edge")).not.toBe(createId("edge"))
  })

  it("seeds valid diagrams for the three engines", () => {
    expect(validateDiagram(createSeedDiagram("SOFTWARE_ARCHITECTURE"), "SOFTWARE_ARCHITECTURE")).toEqual([])
    expect(validateDiagram(createSeedDiagram("UML_CLASS"), "UML_CLASS")).toEqual([])
    expect(validateDiagram(createSeedDiagram("MIND_MAP"), "MIND_MAP")).toEqual([])
  })
})

describe("validation", () => {
  it("rejects self connections and duplicates", () => {
    const snapshot = createSeedDiagram("SOFTWARE_ARCHITECTURE")
    const connection = { source: "arch-gateway", target: "arch-orders" }

    expect(
      validateConnection(
        { source: "arch-gateway", target: "arch-gateway" },
        snapshot.nodes,
        snapshot.edges,
        "SOFTWARE_ARCHITECTURE",
      ),
    ).toMatch(/sí mismo/)

    expect(
      validateConnection(connection, snapshot.nodes, snapshot.edges, "SOFTWARE_ARCHITECTURE"),
    ).toMatch(/ya existe/)

    expect(
      validateConnection(
        { source: "arch-gateway", target: "arch-cloud" },
        snapshot.nodes,
        snapshot.edges,
        "SOFTWARE_ARCHITECTURE",
      ),
    ).toBeNull()
  })

  it("keeps the mind map root-free of incoming links", () => {
    const snapshot = createSeedDiagram("MIND_MAP")
    expect(
      validateConnection(
        { source: "mind-users", target: "mind-root" },
        snapshot.nodes,
        snapshot.edges,
        "MIND_MAP",
      ),
    ).toMatch(/tema central/)
  })
})

describe("serialization", () => {
  it("round-trips nodes, edges and viewport", () => {
    const snapshot = createSeedDiagram("UML_CLASS")
    snapshot.viewport = { x: 12, y: 34, zoom: 1.25 }

    const raw = stringifyDiagram(serializeDiagram("prj-1", "UML_CLASS", "Dominio", snapshot))
    const restored = parseDiagram(raw)

    expect(restored).not.toBeNull()
    expect(restored?.engine).toBe("UML_CLASS")
    expect(restored?.name).toBe("Dominio")
    expect(restored?.snapshot.nodes).toHaveLength(snapshot.nodes.length)
    expect(restored?.snapshot.edges).toHaveLength(snapshot.edges.length)
    expect(restored?.snapshot.viewport).toEqual({ x: 12, y: 34, zoom: 1.25 })
  })

  it("rejects malformed json", () => {
    expect(parseDiagram("not json")).toBeNull()
    expect(parseDiagram(JSON.stringify({ version: 2 }))).toBeNull()
  })
})

describe("history", () => {
  it("undoes and redoes committed snapshots", () => {
    let history = createHistory({ count: 0 })
    history = recordChange(history, history.present, { count: 1 })
    history = recordChange(history, history.present, { count: 2 })

    expect(canUndo(history)).toBe(true)
    expect(canRedo(history)).toBe(false)

    history = undoHistory(history)
    expect(history.present.count).toBe(1)
    expect(canRedo(history)).toBe(true)

    history = redoHistory(history)
    expect(history.present.count).toBe(2)
  })

  it("does not record identical snapshots", () => {
    const initial = createHistory({ count: 0 })
    const next = recordChange(initial, initial.present, { count: 0 })
    expect(next.past).toHaveLength(0)
  })
})
