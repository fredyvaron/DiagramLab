import { describe, expect, it } from "vitest"

import { createHistory } from "@/features/diagram/history"
import type { DiagramEdge, DiagramNode } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

function setup() {
  const nodes = [
    { id: "n1", type: "generic", position: { x: 0, y: 0 }, data: { label: "A" }, selected: true },
    { id: "n2", type: "generic", position: { x: 10, y: 10 }, data: { label: "B" }, selected: false },
  ] as DiagramNode[]
  const edges = [
    {
      id: "e1",
      source: "n1",
      target: "n2",
      type: "relation",
      data: { relation: "flow" },
      selected: true,
    },
  ] as DiagramEdge[]

  useDiagramStore.setState({
    history: createHistory({ nodes, edges, viewport: null }),
    isExporting: false,
    exportSelection: null,
    isDirty: false,
  })
}

describe("export selection", () => {
  it("clears editor highlights during capture and restores them afterwards", () => {
    setup()
    const historyLength = useDiagramStore.getState().history.past.length

    useDiagramStore.getState().beginExport()
    const cleared = useDiagramStore.getState().history.present
    expect(cleared.nodes.every((node) => !node.selected)).toBe(true)
    expect(cleared.edges.every((edge) => !edge.selected)).toBe(true)
    expect(useDiagramStore.getState().isExporting).toBe(true)

    useDiagramStore.getState().endExport()
    const restored = useDiagramStore.getState().history.present
    expect(restored.nodes.map((node) => node.selected)).toEqual([true, false])
    expect(restored.edges.map((edge) => edge.selected)).toEqual([true])
    expect(useDiagramStore.getState().isExporting).toBe(false)
    expect(useDiagramStore.getState().history.past).toHaveLength(historyLength)
    expect(useDiagramStore.getState().isDirty).toBe(false)
  })

  it("is idempotent when nested captures start", () => {
    setup()
    useDiagramStore.getState().beginExport()
    useDiagramStore.getState().beginExport()
    useDiagramStore.getState().endExport()
    expect(useDiagramStore.getState().history.present.nodes[0].selected).toBe(true)
  })
})
