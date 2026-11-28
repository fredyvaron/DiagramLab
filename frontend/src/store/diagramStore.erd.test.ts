import { beforeEach, describe, expect, it } from "vitest"

import { createErdNode } from "@/features/diagram/database/factories"
import { createErdNodeModel } from "@/features/diagram/database/model"
import { validateErdDiagram } from "@/features/diagram/database/validation"
import { createHistory } from "@/features/diagram/history"
import { useDiagramStore } from "@/store/diagramStore"

function table(id: string, name: string) {
  return createErdNode("erdTable", id === "src" ? 0 : 320, 0, {
    id,
    label: name,
    model: createErdNodeModel("erdTable", "POSTGRESQL", { name }),
  })
}

describe("conexiones ERD en el store", () => {
  beforeEach(() => {
    useDiagramStore.setState({
      diagramId: "erd-1",
      engine: "DATABASE_ERD",
      name: "ERD",
      shareRole: null,
      statusMessage: null,
      isDirty: false,
      history: createHistory({
        nodes: [table("src", "USERS"), table("dst", "ORDERS")],
        edges: [],
        viewport: null,
      }),
    })
  })

  it("autocompleta PK y FK al conectar tablas vacías y deja el diagrama guardable", () => {
    useDiagramStore.getState().onConnect({
      source: "src",
      target: "dst",
      sourceHandle: null,
      targetHandle: null,
    })

    const present = useDiagramStore.getState().history.present
    expect(present.edges).toHaveLength(1)
    expect(present.nodes[0].data.erd?.columns[0].primaryKey).toBe(true)
    expect(present.nodes[1].data.erd?.columns[0].foreignKey).toBe(true)
    expect(validateErdDiagram(present)).toEqual([])
  })
})
