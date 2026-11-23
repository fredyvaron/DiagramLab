import type { BackendDiagramType, DiagramResponse } from "@/lib/api"
import { parseDiagram } from "@/features/diagram/serialization"
import type { DiagramEngineType } from "@/features/diagram/types"
import type { DiagramType } from "@/types/diagram"

const ENGINE_TO_LEGACY: Record<DiagramEngineType, DiagramType> = {
  SOFTWARE_ARCHITECTURE: "architecture",
  UML_CLASS: "uml",
  MIND_MAP: "concept",
  GENERIC: "process",
  CLOUD_INFRASTRUCTURE: "infrastructure",
  DATABASE_ERD: "database",
}

export function toBackendDiagramType(engine: DiagramEngineType): BackendDiagramType {
  return engine
}

export function toLegacyDiagramType(engine: DiagramEngineType): DiagramType {
  return ENGINE_TO_LEGACY[engine]
}

/** The persisted document is authoritative so legacy GENERIC ERD diagrams keep their engine. */
export function engineFromDiagramResponse(response: DiagramResponse): DiagramEngineType {
  const document = parseDiagram(response.content)
  if (document) return document.engine
  return response.type
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
