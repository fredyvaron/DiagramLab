import type { DiagramEngineType, RelationKind } from "@/features/diagram/types"
import type { UmlRelationKind, UmlRelationModel } from "@/features/diagram/uml/types"

export type UmlMarkerShape =
  | "none"
  | "arrow"
  | "triangle"
  | "diamond-empty"
  | "diamond-filled"

export interface UmlRelationDefinition {
  kind: UmlRelationKind
  label: string
  description: string
  engines: DiagramEngineType[]
  stroke: string
  strokeWidth: number
  dashArray?: string
  markerEnd?: string
  labelBackground: string
  markerShape: UmlMarkerShape
}

export const UML_RELATION_DEFINITIONS: UmlRelationDefinition[] = [
  {
    kind: "association",
    label: "Association",
    description: "Asociación UML con línea continua.",
    engines: ["UML_CLASS"],
    stroke: "#64748b",
    strokeWidth: 1.8,
    labelBackground: "#f1f5f9",
    markerShape: "none",
  },
  {
    kind: "aggregation",
    label: "Aggregation",
    description: "Agregación: diamante vacío en el extremo agregante.",
    engines: ["UML_CLASS"],
    stroke: "#0284c7",
    strokeWidth: 1.8,
    markerEnd: "url(#dl-diamond-sky)",
    labelBackground: "#f0f9ff",
    markerShape: "diamond-empty",
  },
  {
    kind: "composition",
    label: "Composition",
    description: "Composición: diamante relleno en el extremo propietario.",
    engines: ["UML_CLASS"],
    stroke: "#059669",
    strokeWidth: 2,
    markerEnd: "url(#dl-diamond-emerald-filled)",
    labelBackground: "#ecfdf5",
    markerShape: "diamond-filled",
  },
  {
    kind: "inheritance",
    label: "Inheritance",
    description: "Generalización: triángulo vacío hacia la superclase.",
    engines: ["UML_CLASS"],
    stroke: "#4f46e5",
    strokeWidth: 1.8,
    markerEnd: "url(#dl-triangle-indigo)",
    labelBackground: "#eef2ff",
    markerShape: "triangle",
  },
  {
    kind: "implementation",
    label: "Implementation",
    description: "Realización: línea discontinua y triángulo vacío.",
    engines: ["UML_CLASS"],
    stroke: "#7c3aed",
    strokeWidth: 1.8,
    dashArray: "6 4",
    markerEnd: "url(#dl-triangle-violet)",
    labelBackground: "#f5f3ff",
    markerShape: "triangle",
  },
  {
    kind: "dependency",
    label: "Dependency",
    description: "Dependencia: línea discontinua con punta de flecha.",
    engines: ["UML_CLASS"],
    stroke: "#d97706",
    strokeWidth: 1.6,
    dashArray: "5 4",
    markerEnd: "url(#dl-arrow-amber)",
    labelBackground: "#fffbeb",
    markerShape: "arrow",
  },
]

export const UML_RELATION_MAP = new Map(
  UML_RELATION_DEFINITIONS.map((definition) => [definition.kind, definition]),
)

export function createUmlRelationModel(
  overrides: Partial<UmlRelationModel> = {},
): UmlRelationModel {
  return {
    sourceMultiplicity: "1",
    targetMultiplicity: "1",
    sourceRole: "",
    targetRole: "",
    name: "",
    direction: "none",
    aggregateEnd: "target",
    lineStyle: "solid",
    color: undefined,
    ...overrides,
  }
}

export function isUmlRelationKind(value: string): value is UmlRelationKind {
  return UML_RELATION_MAP.has(value as UmlRelationKind)
}

export function getUmlRelationDefinition(
  kind: RelationKind | UmlRelationKind,
): UmlRelationDefinition {
  const definition = UML_RELATION_MAP.get(kind as UmlRelationKind)
  if (!definition) throw new Error(`Unknown UML relation: ${kind}`)
  return definition
}

export interface UmlRelationVisual {
  markerStart?: UmlMarkerShape
  markerEnd?: UmlMarkerShape
  dashArray?: string
  stroke: string
}

export function getUmlRelationVisual(
  kind: RelationKind | UmlRelationKind,
  model?: UmlRelationModel,
): UmlRelationVisual {
  const definition = getUmlRelationDefinition(kind)
  const direction = model?.direction ?? (definition.markerShape === "none" ? "none" : "forward")
  const aggregateEnd = model?.aggregateEnd ?? "target"
  const style = model?.lineStyle
  const dashArray =
    style === "dashed" ? "8 6" : style === "dotted" ? "2 5" : definition.dashArray
  const stroke = model?.color || definition.stroke

  const base: UmlRelationVisual = { dashArray, stroke }

  if (definition.markerShape === "diamond-empty" || definition.markerShape === "diamond-filled") {
    return aggregateEnd === "source"
      ? { ...base, markerStart: definition.markerShape }
      : { ...base, markerEnd: definition.markerShape }
  }

  if (definition.markerShape === "none") {
    if (direction === "forward") return { ...base, markerEnd: "arrow" }
    if (direction === "backward") return { ...base, markerStart: "arrow" }
    if (direction === "both") return { ...base, markerStart: "arrow", markerEnd: "arrow" }
    return base
  }

  if (direction === "backward") return { ...base, markerStart: definition.markerShape }
  if (direction === "both") {
    return {
      ...base,
      markerStart: definition.markerShape,
      markerEnd: definition.markerShape,
    }
  }
  return { ...base, markerEnd: definition.markerShape }
}
