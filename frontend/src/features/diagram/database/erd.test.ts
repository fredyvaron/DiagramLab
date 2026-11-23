import { describe, expect, it } from "vitest"

import { ERD_NODE_DEFINITIONS, ERD_RELATION_DEFINITIONS } from "@/features/diagram/database/catalog"
import { convertErdDataType, ERD_ENGINES, getErdTypeOptions } from "@/features/diagram/database/dataTypes"
import { generateErdDdl } from "@/features/diagram/database/ddl"
import { createErdSeed } from "@/features/diagram/database/factories"
import { autoLayoutErd } from "@/features/diagram/database/layout"
import { createErdColumn, createErdNodeModel } from "@/features/diagram/database/model"
import type { ErdEngine } from "@/features/diagram/database/types"
import { validateErdDiagram } from "@/features/diagram/database/validation"

describe("ERD catalog", () => {
  it("defines the nine requested database elements", () => {
    expect(ERD_NODE_DEFINITIONS.map((definition) => definition.kind)).toEqual([
      "erdDatabase",
      "erdSchema",
      "erdTable",
      "erdView",
      "erdMaterializedView",
      "erdStoredProcedure",
      "erdFunction",
      "erdTrigger",
      "erdIndex",
    ])
  })

  it("defines the six requested relationship types", () => {
    expect(ERD_RELATION_DEFINITIONS.map((definition) => definition.kind)).toEqual([
      "oneToOne",
      "oneToMany",
      "manyToOne",
      "manyToMany",
      "identifying",
      "nonIdentifying",
    ])
    expect(ERD_RELATION_DEFINITIONS.find((item) => item.kind === "nonIdentifying")).toMatchObject({
      identifying: false,
      dashArray: expect.any(String),
    })
  })

  it("supports four engines with engine-specific types", () => {
    expect(ERD_ENGINES.map((engine) => engine.id)).toEqual([
      "POSTGRESQL",
      "MYSQL",
      "SQL_SERVER",
      "ORACLE",
    ])
    expect(getErdTypeOptions("POSTGRESQL")).toContain("JSONB")
    expect(getErdTypeOptions("MYSQL")).toContain("DATETIME")
    expect(getErdTypeOptions("SQL_SERVER")).toContain("NVARCHAR")
    expect(getErdTypeOptions("ORACLE")).toContain("VARCHAR2")
    expect(convertErdDataType("BIGINT", "POSTGRESQL", "ORACLE")).toBe("NUMBER")
  })
})

describe("ERD model and validation", () => {
  it("creates a consistent seed with a real foreign key", () => {
    const seed = createErdSeed()
    expect(seed.nodes.some((node) => node.type === "erdTable")).toBe(true)
    expect(seed.edges).toHaveLength(1)
    expect(seed.edges[0].type).toBe("erdRelation")
    expect(validateErdDiagram(seed)).toEqual([])
  })

  it("detects a foreign key column that is not marked as FK", () => {
    const seed = createErdSeed()
    const orders = seed.nodes.find((node) => node.id === "erd-orders")!
    orders.data.erd = {
      ...orders.data.erd!,
      columns: orders.data.erd!.columns.map((column) =>
        column.id === "erd-orders-user-id" ? { ...column, foreignKey: false } : column,
      ),
    }
    expect(validateErdDiagram(seed).join(" ")).toContain("debería marcarse como FK")
  })

  it("detects orphan foreign keys and invalid column definitions", () => {
    const seed = createErdSeed()
    const orders = seed.nodes.find((node) => node.id === "erd-orders")!
    orders.data.erd = {
      ...orders.data.erd!,
      columns: [
        ...orders.data.erd!.columns,
        createErdColumn({ name: "orphan_fk", dataType: "BIGINT", foreignKey: true }),
        createErdColumn({ name: "bad_decimal", dataType: "DECIMAL", precision: 2, scale: 4 }),
      ],
    }
    const errors = validateErdDiagram(seed).join(" ")
    expect(errors).toContain("sin una relación")
    expect(errors).toContain("escala mayor que precisión")
  })

  it("groups tables by schema in auto layout", () => {
    const seed = createErdSeed()
    const users = seed.nodes.find((node) => node.id === "erd-users")!
    users.data.erd = { ...users.data.erd!, schema: "sales" }
    const layout = autoLayoutErd(seed)
    const laidOutUsers = layout.nodes.find((node) => node.id === "erd-users")!
    const laidOutOrders = layout.nodes.find((node) => node.id === "erd-orders")!
    expect(laidOutUsers.position.x).not.toBe(laidOutOrders.position.x)
    expect(laidOutUsers.position.y).toBe(laidOutOrders.position.y)
  })
})

describe("ERD DDL and export", () => {
  it.each<ErdEngine>(["POSTGRESQL", "MYSQL", "SQL_SERVER", "ORACLE"])(
    "generates DDL for %s",
    (engine) => {
      const ddl = generateErdDdl(createErdSeed(engine), engine)
      expect(ddl).toContain("CREATE TABLE")
      expect(ddl).toContain("FOREIGN KEY")
      expect(ddl).toContain(engine)
    },
  )

  it("quotes identifiers according to the engine", () => {
    const pg = generateErdDdl(createErdSeed(), "POSTGRESQL")
    const mysql = generateErdDdl(createErdSeed(), "MYSQL")
    expect(pg).toContain('"public"."USERS"')
    expect(mysql).toContain("`public`.`USERS`")
  })

  it("creates node models with the selected engine", () => {
    const model = createErdNodeModel("erdTable", "ORACLE", { name: "CUSTOMERS" })
    expect(model.kind).toBe("erdTable")
    expect(model.engine).toBe("ORACLE")
    expect(model.name).toBe("CUSTOMERS")
  })
})
