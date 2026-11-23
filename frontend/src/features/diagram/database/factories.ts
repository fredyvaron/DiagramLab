import type {
  ConnectionDraft,
  DiagramEdge,
  DiagramNode,
  DiagramNodeData,
  DiagramSnapshot,
} from "@/features/diagram/types"
import { getErdRelationDefinition } from "@/features/diagram/database/catalog"
import {
  createErdColumn,
  createErdEnd,
  createErdId,
  createErdNodeModel,
  createErdRelationModel,
  getDefaultColumnType,
} from "@/features/diagram/database/model"
import type {
  ErdEngine,
  ErdNodeKind,
  ErdRelationKind,
} from "@/features/diagram/database/types"

export interface CreateErdNodeOptions {
  id?: string
  label?: string
  engine?: ErdEngine
  model?: ReturnType<typeof createErdNodeModel>
}

export function createErdNode(
  kind: ErdNodeKind,
  x: number,
  y: number,
  options: CreateErdNodeOptions = {},
): DiagramNode {
  const engine = options.engine ?? "POSTGRESQL"
  const label = options.label ?? options.model?.name ?? kind
  const model = options.model ?? createErdNodeModel(kind, engine, { name: label })

  const data: DiagramNodeData = {
    label,
    description: model.description,
    erd: model,
  }

  return {
    id: options.id ?? createErdId(`erd-${kind}`),
    type: kind,
    position: { x, y },
    data,
    style: { width: 260, height: estimateErdHeight(model) },
  }
}

export function estimateErdHeight(model: ReturnType<typeof createErdNodeModel>): number {
  if (model.kind === "erdTable" || model.kind === "erdView" || model.kind === "erdMaterializedView") {
    return Math.max(120, 72 + model.columns.length * 26)
  }
  return 116
}

export interface CreateErdEdgeOptions {
  id?: string
  sourceColumnId?: string
  targetColumnId?: string
  name?: string
  identifying?: boolean
  sourceOptional?: boolean
  targetOptional?: boolean
}

export function createErdEdge(
  connection: ConnectionDraft,
  relation: ErdRelationKind,
  options: CreateErdEdgeOptions = {},
): DiagramEdge {
  const definition = getErdRelationDefinition(relation)
  return {
    id: options.id ?? createErdId("erd-edge"),
    type: "erdRelation",
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? undefined,
    targetHandle: connection.targetHandle ?? undefined,
    data: {
      relation,
      label: options.name ?? "",
      lineStyle: definition.identifying ? "solid" : "dashed",
      color: definition.stroke,
      erd: createErdRelationModel({
        source: createErdEnd({
          cardinality: definition.cardinality,
          optional: options.sourceOptional ?? false,
        }),
        target: createErdEnd({
          cardinality:
            definition.cardinality === "ONE_TO_MANY"
              ? "MANY_TO_ONE"
              : definition.cardinality === "MANY_TO_ONE"
                ? "ONE_TO_MANY"
                : definition.cardinality,
          optional: options.targetOptional ?? false,
        }),
        sourceColumnId: options.sourceColumnId ?? "",
        targetColumnId: options.targetColumnId ?? "",
        foreignKey: true,
        identifying: options.identifying ?? definition.identifying,
        name: options.name ?? "",
        color: definition.stroke,
      }),
    },
  }
}

export function createErdSeed(engine: ErdEngine = "POSTGRESQL"): DiagramSnapshot {
  const stringType = getDefaultColumnType(engine)

  const users = createErdNode("erdTable", 220, 140, {
    id: "erd-users",
    engine,
    model: createErdNodeModel("erdTable", engine, {
      name: "USERS",
      schema: "public",
      description: "Usuarios del sistema.",
      columns: [
        createErdColumn({
          id: "erd-users-id",
          name: "id",
          dataType: "BIGINT",
          primaryKey: true,
          nullable: false,
          autoIncrement: true,
        }),
        createErdColumn({ id: "erd-users-name", name: "name", dataType: stringType, length: 150 }),
        createErdColumn({
          id: "erd-users-email",
          name: "email",
          dataType: stringType,
          length: 150,
          unique: true,
          nullable: false,
        }),
        createErdColumn({ id: "erd-users-created", name: "created_at", dataType: "TIMESTAMP" }),
      ],
    }),
  })

  const orders = createErdNode("erdTable", 620, 140, {
    id: "erd-orders",
    engine,
    model: createErdNodeModel("erdTable", engine, {
      name: "ORDERS",
      schema: "public",
      description: "Pedidos de los usuarios.",
      columns: [
        createErdColumn({
          id: "erd-orders-id",
          name: "id",
          dataType: "BIGINT",
          primaryKey: true,
          nullable: false,
          autoIncrement: true,
        }),
        createErdColumn({
          id: "erd-orders-user-id",
          name: "user_id",
          dataType: "BIGINT",
          foreignKey: true,
          nullable: false,
        }),
        createErdColumn({ name: "total", dataType: "DECIMAL", precision: 12, scale: 2 }),
        createErdColumn({ name: "status", dataType: stringType, length: 30 }),
      ],
    }),
  })

  const schema = createErdNode("erdSchema", 220, 30, {
    id: "erd-schema-public",
    engine,
    model: createErdNodeModel("erdSchema", engine, { name: "public", description: "Esquema principal." }),
  })

  const database = createErdNode("erdDatabase", 30, 30, {
    id: "erd-database-main",
    engine,
    model: createErdNodeModel("erdDatabase", engine, { name: "app_db", description: "Base de datos principal." }),
  })

  return {
    viewport: null,
    nodes: [database, schema, users, orders],
    edges: [
      createErdEdge(
        { source: "erd-users", target: "erd-orders" },
        "oneToMany",
        {
          id: "erd-edge-users-orders",
          sourceColumnId: "erd-users-id",
          targetColumnId: "erd-orders-user-id",
          name: "orders",
          identifying: true,
        },
      ),
    ],
  }
}
