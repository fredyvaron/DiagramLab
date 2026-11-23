import { isNodeKind, isRelationKind } from "@/features/diagram/catalog"
import type {
  DiagramEdge,
  DiagramEdgeData,
  DiagramEngineType,
  DiagramNode,
  DiagramNodeData,
  PersistedDiagram,
} from "@/features/diagram/types"
import type { CSSProperties } from "react"

const VALID_ENGINES: DiagramEngineType[] = [
  "SOFTWARE_ARCHITECTURE",
  "UML_CLASS",
  "MIND_MAP",
  "GENERIC",
  "CLOUD_INFRASTRUCTURE",
  "DATABASE_ERD",
]

export const CURRENT_SCHEMA_VERSION = 2

export interface SerializeOptions {
  createdAt?: string
  savedAt?: string
  schemaVersion?: number
}

export interface ParseResult {
  document: PersistedDiagram | null
  errors: string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function nonBlankString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function serializeDiagram(
  id: string,
  engine: DiagramEngineType,
  name: string,
  snapshot: PersistedDiagram["snapshot"],
  metadata?: PersistedDiagram["metadata"],
  options: SerializeOptions = {},
): PersistedDiagram {
  const savedAt = options.savedAt ?? new Date().toISOString()
  return {
    version: 1,
    schemaVersion: options.schemaVersion ?? CURRENT_SCHEMA_VERSION,
    id,
    engine,
    name,
    createdAt: options.createdAt ?? savedAt,
    updatedAt: savedAt,
    savedAt,
    ...(metadata ? { metadata } : {}),
    snapshot: {
      nodes: snapshot.nodes,
      edges: snapshot.edges,
      viewport: snapshot.viewport,
    },
  }
}

/** Creates the canonical document for a brand-new diagram: empty canvas and initial viewport. */
export function createEmptyDiagramDocument(
  id: string,
  engine: DiagramEngineType,
  name: string,
  metadata?: PersistedDiagram["metadata"],
): PersistedDiagram {
  const now = new Date().toISOString()
  return serializeDiagram(
    id,
    engine,
    name,
    { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
    metadata,
    { createdAt: now, savedAt: now },
  )
}

export function stringifyDiagram(diagram: PersistedDiagram): string {
  return JSON.stringify(diagram, null, 2)
}

function checkEnvelope(parsed: unknown): string[] {
  if (!isRecord(parsed)) return ["El documento debe ser un objeto JSON."]
  const errors: string[] = []
  if (parsed.version !== 1) errors.push("La versión del documento debe ser 1.")
  if (!nonBlankString(parsed.id)) errors.push("Falta el identificador del diagrama.")
  if (typeof parsed.name !== "string") errors.push("Falta el nombre del diagrama.")
  if (!VALID_ENGINES.includes(parsed.engine as DiagramEngineType)) {
    errors.push("El tipo de diagrama no es válido.")
  }
  if (parsed.schemaVersion !== undefined && (!Number.isInteger(parsed.schemaVersion) || (parsed.schemaVersion as number) < 1)) {
    errors.push("La versión del esquema no es válida.")
  }
  const snapshot = parsed.snapshot
  if (!isRecord(snapshot)) {
    errors.push("Falta el snapshot del diagrama.")
    return errors
  }
  if (!Array.isArray(snapshot.nodes)) errors.push("Falta la lista de nodos.")
  if (!Array.isArray(snapshot.edges)) errors.push("Falta la lista de conexiones.")
  return errors
}

function checkSnapshot(parsed: Record<string, unknown>): string[] {
  const errors: string[] = []
  const snapshot = parsed.snapshot as Record<string, unknown>
  const nodes = Array.isArray(snapshot.nodes) ? snapshot.nodes : []
  const edges = Array.isArray(snapshot.edges) ? snapshot.edges : []
  const ids = new Set<string>()
  const nodeIds = new Set<string>()

  nodes.forEach((value, index) => {
    const label = `nodo ${index + 1}`
    if (!isRecord(value)) {
      errors.push(`El ${label} no es un objeto válido.`)
      return
    }
    if (!nonBlankString(value.id)) errors.push(`El ${label} no tiene un id válido.`)
    else if (ids.has(value.id)) errors.push(`Id duplicado: ${value.id}.`)
    else {
      ids.add(value.id)
      nodeIds.add(value.id)
    }
    if (typeof value.type !== "string" || !isNodeKind(value.type)) {
      errors.push(`El ${label} tiene un tipo desconocido.`)
    }
    if (
      !isRecord(value.position) ||
      !isFiniteNumber(value.position.x) ||
      !isFiniteNumber(value.position.y)
    ) {
      errors.push(`El ${label} tiene una posición inválida.`)
    }
    if (!isRecord(value.data) || typeof value.data.label !== "string") {
      errors.push(`El ${label} no tiene datos válidos.`)
    }
  })

  edges.forEach((value, index) => {
    const label = `conexión ${index + 1}`
    if (!isRecord(value)) {
      errors.push(`La ${label} no es un objeto válido.`)
      return
    }
    if (!nonBlankString(value.id)) errors.push(`La ${label} no tiene un id válido.`)
    else if (ids.has(value.id)) errors.push(`Id duplicado: ${value.id}.`)
    else ids.add(value.id)
    if (!nonBlankString(value.source) || !nonBlankString(value.target)) {
      errors.push(`La ${label} no tiene extremos válidos.`)
    } else if (!nodeIds.has(value.source) || !nodeIds.has(value.target)) {
      errors.push(`La ${label} apunta a un nodo inexistente.`)
    }
    if (
      !isRecord(value.data) ||
      typeof value.data.relation !== "string" ||
      !isRelationKind(value.data.relation)
    ) {
      errors.push(`La ${label} tiene una relación desconocida.`)
    }
  })

  const viewport = snapshot.viewport
  if (
    !isRecord(viewport) ||
    !isFiniteNumber(viewport.x) ||
    !isFiniteNumber(viewport.y) ||
    !isFiniteNumber(viewport.zoom) ||
    viewport.zoom <= 0
  ) {
    errors.push("El viewport del diagrama no es válido.")
  }

  return errors
}

function normalizeNode(value: Record<string, unknown>): DiagramNode | null {
  const position = value.position
  if (
    typeof value.id !== "string" ||
    typeof value.type !== "string" ||
    !isNodeKind(value.type) ||
    !isRecord(position) ||
    !isFiniteNumber(position.x) ||
    !isFiniteNumber(position.y) ||
    !isRecord(value.data) ||
    typeof value.data.label !== "string"
  ) {
    return null
  }

  const data = { ...value.data } as unknown as DiagramNodeData
  const node: DiagramNode = {
    id: value.id,
    type: value.type,
    position: { x: position.x, y: position.y },
    data: {
      ...data,
      label: data.label,
      groupIds: Array.isArray(data.groupIds) ? data.groupIds : [],
    },
  }

  if (typeof value.parentId === "string") node.parentId = value.parentId
  if (typeof value.hidden === "boolean") node.hidden = value.hidden
  if (isRecord(value.style)) node.style = value.style as CSSProperties
  if (typeof value.selected === "boolean") node.selected = value.selected
  if (typeof value.dragging === "boolean") node.dragging = value.dragging

  return node
}

function normalizeEdge(value: Record<string, unknown>): DiagramEdge | null {
  if (
    typeof value.id !== "string" ||
    typeof value.source !== "string" ||
    typeof value.target !== "string" ||
    !isRecord(value.data) ||
    typeof value.data.relation !== "string" ||
    !isRelationKind(value.data.relation)
  ) {
    return null
  }

  const edge: DiagramEdge = {
    id: value.id,
    type: value.type === "erdRelation" ? "erdRelation" : "relation",
    source: value.source,
    target: value.target,
    data: { ...value.data } as unknown as DiagramEdgeData,
  }

  if (typeof value.sourceHandle === "string") edge.sourceHandle = value.sourceHandle
  if (typeof value.targetHandle === "string") edge.targetHandle = value.targetHandle
  if (typeof value.selected === "boolean") edge.selected = value.selected

  return edge
}

/** Parses a diagram document. Strict mode rejects any invalid node, connection or viewport. */
export function parseDiagramResult(raw: string | null | undefined, strict = false): ParseResult {
  if (!raw) return { document: null, errors: ["El documento está vacío."] }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { document: null, errors: ["El archivo no contiene JSON válido."] }
  }

  const errors = checkEnvelope(parsed)
  if (errors.length > 0) return { document: null, errors }
  const envelope = parsed as Record<string, unknown>
  const snapshot = envelope.snapshot as Record<string, unknown>

  if (strict) {
    const snapshotErrors = checkSnapshot(envelope)
    if (snapshotErrors.length > 0) return { document: null, errors: snapshotErrors }
  }

  const nodes = (snapshot.nodes as unknown[])
    .filter(isRecord)
    .map(normalizeNode)
    .filter((node): node is DiagramNode => node !== null)

  const edges = (snapshot.edges as unknown[])
    .filter(isRecord)
    .map(normalizeEdge)
    .filter((edge): edge is DiagramEdge => edge !== null)

  const viewportValue = snapshot.viewport
  const viewport =
    isRecord(viewportValue) &&
    isFiniteNumber(viewportValue.x) &&
    isFiniteNumber(viewportValue.y) &&
    isFiniteNumber(viewportValue.zoom)
      ? { x: viewportValue.x, y: viewportValue.y, zoom: viewportValue.zoom }
      : null

  const savedAt = typeof envelope.savedAt === "string" ? envelope.savedAt : ""
  return {
    errors: [],
    document: {
      version: 1,
      schemaVersion:
        typeof envelope.schemaVersion === "number" ? envelope.schemaVersion : 1,
      id: envelope.id as string,
      engine: envelope.engine as DiagramEngineType,
      name: envelope.name as string,
      createdAt: typeof envelope.createdAt === "string" ? envelope.createdAt : savedAt,
      updatedAt: typeof envelope.updatedAt === "string" ? envelope.updatedAt : savedAt,
      savedAt,
      ...(isRecord(envelope.metadata) && typeof envelope.metadata.erdEngine === "string"
        ? {
            metadata: {
              erdEngine: envelope.metadata.erdEngine as NonNullable<
                PersistedDiagram["metadata"]
              >["erdEngine"],
            },
          }
        : {}),
      snapshot: { nodes, edges, viewport },
    },
  }
}

export function parseDiagram(raw: string | null | undefined): PersistedDiagram | null {
  return parseDiagramResult(raw).document
}

export function parseDiagramForImport(raw: string | null | undefined): ParseResult {
  return parseDiagramResult(raw, true)
}

export function storageKey(id: string): string {
  return `diagramlab:diagram:${id}`
}
