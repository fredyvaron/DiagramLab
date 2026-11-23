import {
  Boxes,
  Braces,
  Code2,
  Database,
  Eye,
  Layers3,
  ListOrdered,
  Table2,
  Zap,
  type LucideIcon,
} from "lucide-react"

import { createErdNodeModel } from "@/features/diagram/database/model"
import type { ErdEngine, ErdNodeKind, ErdRelationKind } from "@/features/diagram/database/types"
import type { DiagramEngineType, RelationKind } from "@/features/diagram/types"

export interface ErdNodeDefinition {
  kind: ErdNodeKind
  label: string
  description: string
  engine: DiagramEngineType
  icon: LucideIcon
  tone: "indigo" | "violet" | "sky" | "emerald" | "amber" | "slate"
  defaultData: (engine?: ErdEngine) => Record<string, unknown>
}

export interface ErdRelationDefinition {
  kind: ErdRelationKind
  label: string
  description: string
  engines: DiagramEngineType[]
  stroke: string
  strokeWidth: number
  dashArray?: string
  labelBackground: string
  cardinality: "ONE_TO_ONE" | "ONE_TO_MANY" | "MANY_TO_ONE" | "MANY_TO_MANY"
  identifying: boolean
}

export const ERD_NODE_DEFINITIONS: ErdNodeDefinition[] = [
  {
    kind: "erdDatabase",
    label: "Database",
    description: "Motor o instancia de base de datos.",
    engine: "DATABASE_ERD",
    icon: Database,
    tone: "emerald",
    defaultData: (engine) => ({ label: "database", erd: createErdNodeModel("erdDatabase", engine) }),
  },
  {
    kind: "erdSchema",
    label: "Schema",
    description: "Esquema o namespace lógico.",
    engine: "DATABASE_ERD",
    icon: Layers3,
    tone: "indigo",
    defaultData: (engine) => ({ label: "public", erd: createErdNodeModel("erdSchema", engine) }),
  },
  {
    kind: "erdTable",
    label: "Table",
    description: "Tabla relacional con columnas.",
    engine: "DATABASE_ERD",
    icon: Table2,
    tone: "violet",
    defaultData: (engine) => ({ label: "table_name", erd: createErdNodeModel("erdTable", engine) }),
  },
  {
    kind: "erdView",
    label: "View",
    description: "Vista estándar.",
    engine: "DATABASE_ERD",
    icon: Eye,
    tone: "sky",
    defaultData: (engine) => ({ label: "view_name", erd: createErdNodeModel("erdView", engine) }),
  },
  {
    kind: "erdMaterializedView",
    label: "Materialized View",
    description: "Vista materializada.",
    engine: "DATABASE_ERD",
    icon: Boxes,
    tone: "sky",
    defaultData: (engine) => ({ label: "mv_name", erd: createErdNodeModel("erdMaterializedView", engine) }),
  },
  {
    kind: "erdStoredProcedure",
    label: "Stored Procedure",
    description: "Procedimiento almacenado.",
    engine: "DATABASE_ERD",
    icon: Code2,
    tone: "amber",
    defaultData: (engine) => ({ label: "procedure_name", erd: createErdNodeModel("erdStoredProcedure", engine) }),
  },
  {
    kind: "erdFunction",
    label: "Function",
    description: "Función de base de datos.",
    engine: "DATABASE_ERD",
    icon: Braces,
    tone: "amber",
    defaultData: (engine) => ({ label: "function_name", erd: createErdNodeModel("erdFunction", engine) }),
  },
  {
    kind: "erdTrigger",
    label: "Trigger",
    description: "Disparador de tabla.",
    engine: "DATABASE_ERD",
    icon: Zap,
    tone: "amber",
    defaultData: (engine) => ({ label: "trigger_name", erd: createErdNodeModel("erdTrigger", engine) }),
  },
  {
    kind: "erdIndex",
    label: "Index",
    description: "Índice sobre una o varias columnas.",
    engine: "DATABASE_ERD",
    icon: ListOrdered,
    tone: "slate",
    defaultData: (engine) => ({ label: "idx_name", erd: createErdNodeModel("erdIndex", engine) }),
  },
]

export const ERD_RELATION_DEFINITIONS: ErdRelationDefinition[] = [
  {
    kind: "oneToOne",
    label: "One to One",
    description: "Una fila se relaciona con como máximo una fila.",
    engines: ["DATABASE_ERD"],
    stroke: "#6366f1",
    strokeWidth: 1.8,
    labelBackground: "#eef2ff",
    cardinality: "ONE_TO_ONE",
    identifying: true,
  },
  {
    kind: "oneToMany",
    label: "One to Many",
    description: "Una fila se relaciona con muchas filas.",
    engines: ["DATABASE_ERD"],
    stroke: "#7c3aed",
    strokeWidth: 1.8,
    labelBackground: "#f5f3ff",
    cardinality: "ONE_TO_MANY",
    identifying: true,
  },
  {
    kind: "manyToOne",
    label: "Many to One",
    description: "Muchas filas se relacionan con una fila.",
    engines: ["DATABASE_ERD"],
    stroke: "#0ea5e9",
    strokeWidth: 1.8,
    labelBackground: "#f0f9ff",
    cardinality: "MANY_TO_ONE",
    identifying: true,
  },
  {
    kind: "manyToMany",
    label: "Many to Many",
    description: "Relación muchos a muchos, normalmente mediante tabla puente.",
    engines: ["DATABASE_ERD"],
    stroke: "#8b5cf6",
    strokeWidth: 1.8,
    labelBackground: "#f5f3ff",
    cardinality: "MANY_TO_MANY",
    identifying: false,
  },
  {
    kind: "identifying",
    label: "Identifying",
    description: "Relación de identificación: la FK forma parte de la PK.",
    engines: ["DATABASE_ERD"],
    stroke: "#059669",
    strokeWidth: 2,
    labelBackground: "#ecfdf5",
    cardinality: "ONE_TO_MANY",
    identifying: true,
  },
  {
    kind: "nonIdentifying",
    label: "Non-identifying",
    description: "Relación no identificante, línea discontinua.",
    engines: ["DATABASE_ERD"],
    stroke: "#d97706",
    strokeWidth: 1.8,
    dashArray: "7 5",
    labelBackground: "#fffbeb",
    cardinality: "ONE_TO_MANY",
    identifying: false,
  },
]

export const ERD_RELATION_MAP = new Map(
  ERD_RELATION_DEFINITIONS.map((definition) => [definition.kind, definition]),
)

export function isErdRelationKind(value: string): value is ErdRelationKind {
  return ERD_RELATION_MAP.has(value as ErdRelationKind)
}

export function getErdRelationDefinition(kind: RelationKind | ErdRelationKind): ErdRelationDefinition {
  const definition = ERD_RELATION_MAP.get(kind as ErdRelationKind)
  if (!definition) throw new Error(`Unknown ERD relation: ${kind}`)
  return definition
}
