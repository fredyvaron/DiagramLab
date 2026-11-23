export type DiagramType =
  | "architecture"
  | "uml"
  | "concept"
  | "process"
  | "database"
  | "infrastructure"

export interface DiagramProject {
  id: string
  name: string
  type: DiagramType
  description: string
  updatedAt: string
  owner: string
  collaborators: number
  accent: "indigo" | "violet" | "sky" | "emerald" | "amber"
}

export interface DiagramTemplate {
  id: string
  name: string
  type: DiagramType
  description: string
  category: "Arquitectura" | "UML" | "Conceptual" | "Negocio" | "Infraestructura"
  popular?: boolean
}

export const DIAGRAM_TYPE_LABELS: Record<DiagramType, string> = {
  architecture: "Arquitectura",
  uml: "UML",
  concept: "Mapa conceptual",
  process: "Procesos",
  database: "Base de datos",
  infrastructure: "Infraestructura cloud",
}
