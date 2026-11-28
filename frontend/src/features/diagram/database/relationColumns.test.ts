import { describe, expect, it } from "vitest"

import { createErdEdge, createErdNode } from "@/features/diagram/database/factories"
import { createErdColumn, createErdNodeModel } from "@/features/diagram/database/model"
import { repairErdRelations, resolveErdRelationColumns } from "@/features/diagram/database/relationColumns"
import type { ErdNodeModel } from "@/features/diagram/database/types"
import { validateErdDiagram } from "@/features/diagram/database/validation"
import type { DiagramSnapshot } from "@/features/diagram/types"

function table(id: string, name: string, model: ErdNodeModel) {
  return createErdNode("erdTable", 0, 0, { id, label: name, model })
}

describe("columnas de relaciones ERD", () => {
  it("usa claves existentes cuando son válidas", () => {
    const source = createErdNodeModel("erdTable", "POSTGRESQL", {
      name: "USERS",
      columns: [createErdColumn({ id: "u-id", name: "id", primaryKey: true, nullable: false })],
    })
    const target = createErdNodeModel("erdTable", "POSTGRESQL", {
      name: "ORDERS",
      columns: [createErdColumn({ id: "o-user", name: "user_id", foreignKey: true })],
    })

    const resolved = resolveErdRelationColumns(source, target)

    expect(resolved).toEqual({
      sourceColumnId: "u-id",
      targetColumnId: "o-user",
    })
  })

  it("propone PK y FK cuando las tablas no tienen columnas", () => {
    const source = createErdNodeModel("erdTable", "POSTGRESQL", { name: "USERS" })
    const target = createErdNodeModel("erdTable", "POSTGRESQL", { name: "ORDERS" })

    const resolved = resolveErdRelationColumns(source, target)

    expect(resolved.sourceColumn?.primaryKey).toBe(true)
    expect(resolved.targetColumn?.foreignKey).toBe(true)
    expect(resolved.targetColumn?.name).toBe("user_id")
    expect(resolved.sourceColumnId).toBeTruthy()
    expect(resolved.targetColumnId).toBeTruthy()
  })

  it("repara una relación con columnas vacías y deja el diagrama válido", () => {
    const source = table("src", "USERS", createErdNodeModel("erdTable", "POSTGRESQL", {
      name: "USERS",
      columns: [createErdColumn({ id: "u-id", name: "id", primaryKey: true, nullable: false })],
    }))
    const target = table("dst", "ORDERS", createErdNodeModel("erdTable", "POSTGRESQL", { name: "ORDERS" }))
    const edge = createErdEdge({ source: "src", target: "dst" }, "oneToMany")
    const snapshot: DiagramSnapshot = { nodes: [source, target], edges: [edge], viewport: null }

    const { snapshot: repaired, repaired: count } = repairErdRelations(snapshot)

    expect(count).toBe(1)
    expect(repaired.edges[0].data?.erd?.sourceColumnId).toBe("u-id")
    expect(repaired.nodes[1].data.erd?.columns).toHaveLength(1)
    expect(repaired.nodes[1].data.erd?.columns[0].foreignKey).toBe(true)
    expect(validateErdDiagram(repaired)).toEqual([])
  })

  it("no modifica relaciones ya válidas", () => {
    const source = table("src", "USERS", createErdNodeModel("erdTable", "POSTGRESQL", {
      name: "USERS",
      columns: [createErdColumn({ id: "u-id", name: "id", primaryKey: true, nullable: false })],
    }))
    const target = table("dst", "ORDERS", createErdNodeModel("erdTable", "POSTGRESQL", {
      name: "ORDERS",
      columns: [createErdColumn({ id: "o-user", name: "user_id", foreignKey: true })],
    }))
    const edge = createErdEdge({ source: "src", target: "dst" }, "oneToMany", {
      sourceColumnId: "u-id",
      targetColumnId: "o-user",
    })
    const snapshot: DiagramSnapshot = { nodes: [source, target], edges: [edge], viewport: null }

    const result = repairErdRelations(snapshot)

    expect(result.repaired).toBe(0)
    expect(result.snapshot).toBe(snapshot)
  })
})
