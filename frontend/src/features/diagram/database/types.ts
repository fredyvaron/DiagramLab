export type ErdEngine = "POSTGRESQL" | "MYSQL" | "SQL_SERVER" | "ORACLE"

export type ErdNodeKind =
  | "erdDatabase"
  | "erdSchema"
  | "erdTable"
  | "erdView"
  | "erdMaterializedView"
  | "erdStoredProcedure"
  | "erdFunction"
  | "erdTrigger"
  | "erdIndex"

export interface ErdColumn {
  id: string
  name: string
  dataType: string
  length?: number
  precision?: number
  scale?: number
  primaryKey: boolean
  foreignKey: boolean
  nullable: boolean
  unique: boolean
  autoIncrement: boolean
  defaultValue?: string
  description?: string
}

export type ErdIndexType = "BTREE" | "HASH" | "GIN" | "FULLTEXT"

export interface ErdIndex {
  id: string
  name: string
  columns: string[]
  type: ErdIndexType
  unique: boolean
}

export type ErdConstraintType =
  | "PRIMARY_KEY"
  | "FOREIGN_KEY"
  | "UNIQUE"
  | "CHECK"
  | "NOT_NULL"

export interface ErdConstraint {
  id: string
  name: string
  type: ErdConstraintType
  columns: string[]
  expression?: string
}

export interface ErdNodeModel {
  kind: ErdNodeKind
  name: string
  schema: string
  description: string
  columns: ErdColumn[]
  indexes: ErdIndex[]
  constraints: ErdConstraint[]
  engine: ErdEngine
  definition?: string
  collapsed: boolean
  color?: string
}

export type ErdCardinality =
  | "ONE_TO_ONE"
  | "ONE_TO_MANY"
  | "MANY_TO_ONE"
  | "MANY_TO_MANY"

export type ErdRelationKind =
  | "oneToOne"
  | "oneToMany"
  | "manyToOne"
  | "manyToMany"
  | "identifying"
  | "nonIdentifying"

export interface ErdEndModel {
  cardinality: ErdCardinality
  optional: boolean
  role: string
}

export interface ErdRelationModel {
  source: ErdEndModel
  target: ErdEndModel
  sourceColumnId: string
  targetColumnId: string
  foreignKey: boolean
  identifying: boolean
  name: string
  color?: string
}
