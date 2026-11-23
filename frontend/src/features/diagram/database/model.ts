import type {
  ErdColumn,
  ErdConstraint,
  ErdEndModel,
  ErdEngine,
  ErdIndex,
  ErdNodeKind,
  ErdNodeModel,
  ErdRelationModel,
} from "@/features/diagram/database/types"
import { ERD_ENGINE_CONFIGS } from "@/features/diagram/database/dataTypes"

export function createErdId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

export function createErdColumn(overrides: Partial<ErdColumn> = {}): ErdColumn {
  return {
    id: createErdId("erd-col"),
    name: "new_column",
    dataType: "VARCHAR",
    length: undefined,
    precision: undefined,
    scale: undefined,
    primaryKey: false,
    foreignKey: false,
    nullable: true,
    unique: false,
    autoIncrement: false,
    defaultValue: "",
    description: "",
    ...overrides,
  }
}

export function createErdIndex(overrides: Partial<ErdIndex> = {}): ErdIndex {
  return {
    id: createErdId("erd-index"),
    name: "idx_new",
    columns: [],
    type: "BTREE",
    unique: false,
    ...overrides,
  }
}

export function createErdConstraint(
  overrides: Partial<ErdConstraint> = {},
): ErdConstraint {
  return {
    id: createErdId("erd-constraint"),
    name: "constraint_new",
    type: "UNIQUE",
    columns: [],
    ...overrides,
  }
}

const DEFAULT_NAMES: Record<ErdNodeKind, string> = {
  erdDatabase: "database",
  erdSchema: "public",
  erdTable: "table_name",
  erdView: "view_name",
  erdMaterializedView: "mv_name",
  erdStoredProcedure: "procedure_name",
  erdFunction: "function_name",
  erdTrigger: "trigger_name",
  erdIndex: "idx_name",
}

export function createErdNodeModel(
  kind: ErdNodeKind,
  engine: ErdEngine = "POSTGRESQL",
  overrides: Partial<ErdNodeModel> = {},
): ErdNodeModel {
  const name = overrides.name ?? DEFAULT_NAMES[kind]
  return {
    kind,
    schema: "public",
    description: "",
    columns: [],
    indexes: [],
    constraints: [],
    engine,
    collapsed: false,
    color: undefined,
    ...overrides,
    name,
  }
}

export function createErdEnd(overrides: Partial<ErdEndModel> = {}): ErdEndModel {
  return {
    cardinality: "ONE_TO_MANY",
    optional: false,
    role: "",
    ...overrides,
  }
}

export function createErdRelationModel(
  overrides: Partial<ErdRelationModel> = {},
): ErdRelationModel {
  return {
    source: createErdEnd({ cardinality: "ONE_TO_ONE" }),
    target: createErdEnd({ cardinality: "MANY_TO_ONE" }),
    sourceColumnId: "",
    targetColumnId: "",
    foreignKey: true,
    identifying: true,
    name: "",
    color: undefined,
    ...overrides,
  }
}

export function getDefaultColumnType(engine: ErdEngine): string {
  return ERD_ENGINE_CONFIGS[engine].defaultType
}
