import {
  Boxes,
  Braces,
  Circle,
  Cloud,
  Component,
  Database,
  GitBranch,
  Globe,
  Hash,
  Layers,
  ListOrdered,
  Network,
  Package,
  Server,
  Waypoints,
  type LucideIcon,
} from "lucide-react"

import type {
  DiagramEngineType,
  DiagramNodeData,
  DiagramNodeKind,
  RelationKind,
} from "@/features/diagram/types"
import { CLOUD_RELATION_DEFINITIONS } from "@/features/diagram/cloud/relations"
import {
  ERD_NODE_DEFINITIONS,
  ERD_RELATION_DEFINITIONS,
} from "@/features/diagram/database/catalog"
import {
  createUmlAttribute,
  createUmlClassModel,
  createUmlConstant,
  createUmlMethod,
  estimateUmlSize,
} from "@/features/diagram/uml/format"
import { UML_RELATION_DEFINITIONS } from "@/features/diagram/uml/relations"
import type { UmlElementKind } from "@/features/diagram/uml/types"
import type { CloudRelationCategory } from "@/features/diagram/types"
import type { DiagramType } from "@/types/diagram"

export interface NodeDefinition {
  kind: DiagramNodeKind
  label: string
  description: string
  engine: DiagramEngineType
  icon: LucideIcon
  tone: "indigo" | "violet" | "sky" | "emerald" | "amber" | "slate"
  defaultData: () => DiagramNodeData
}

export interface RelationDefinition {
  kind: RelationKind
  label: string
  description: string
  engines: DiagramEngineType[]
  stroke: string
  strokeWidth: number
  dashArray?: string
  markerEnd?: string
  animated?: boolean
  labelBackground: string
  relationCategory?: CloudRelationCategory
  protocol?: string
}

const erdDefaults = (kind: (typeof ERD_NODE_DEFINITIONS)[number]["kind"]): DiagramNodeData => {
  const definition = ERD_NODE_DEFINITIONS.find((item) => item.kind === kind)
  if (!definition) throw new Error(`Unknown ERD node kind: ${kind}`)
  return definition.defaultData() as DiagramNodeData
}

const classDefaults = (
  label: string,
  kind: UmlElementKind = "class",
  overrides: Partial<ReturnType<typeof createUmlClassModel>> = {},
): DiagramNodeData => {
  const model = createUmlClassModel(kind, overrides)
  const size = estimateUmlSize(model, label)
  return {
    label,
    stereotype: model.stereotype,
    attributes: [],
    methods: [],
    uml: model,
    size,
  }
}

export const NODE_DEFINITIONS: NodeDefinition[] = [
  {
    kind: "apiGateway",
    label: "API Gateway",
    description: "Punto de entrada y enrutamiento.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Network,
    tone: "indigo",
    defaultData: () => ({ label: "API Gateway", description: "Enrutamiento y autenticación" }),
  },
  {
    kind: "microservice",
    label: "Microservice",
    description: "Servicio independiente y desplegable.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Boxes,
    tone: "violet",
    defaultData: () => ({ label: "Microservice", description: "Dominio del servicio" }),
  },
  {
    kind: "database",
    label: "Database",
    description: "Almacenamiento persistente.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Database,
    tone: "emerald",
    defaultData: () => ({ label: "Database", description: "Persistencia" }),
  },
  {
    kind: "externalApi",
    label: "External API",
    description: "Servicio de un tercero.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Globe,
    tone: "sky",
    defaultData: () => ({ label: "External API", description: "Integración externa" }),
  },
  {
    kind: "queue",
    label: "Queue",
    description: "Cola de mensajes o eventos.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: ListOrdered,
    tone: "amber",
    defaultData: () => ({ label: "Queue", description: "Mensajería asíncrona" }),
  },
  {
    kind: "server",
    label: "Server",
    description: "Servidor o instancia de cómputo.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Server,
    tone: "slate",
    defaultData: () => ({ label: "Server", description: "Cómputo" }),
  },
  {
    kind: "cloudComponent",
    label: "Cloud Component",
    description: "Servicio administrado en la nube.",
    engine: "SOFTWARE_ARCHITECTURE",
    icon: Cloud,
    tone: "sky",
    defaultData: () => ({ label: "Cloud Component", description: "Infraestructura cloud" }),
  },
  {
    kind: "class",
    label: "Class",
    description: "Clase UML con atributos y operaciones.",
    engine: "UML_CLASS",
    icon: Braces,
    tone: "violet",
    defaultData: () =>
      classDefaults("ClassName", "class", {
        attributes: [createUmlAttribute({ name: "id", type: "Long", visibility: "-" })],
        methods: [createUmlMethod({ name: "validate", returnType: "Boolean" })],
      }),
  },
  {
    kind: "interface",
    label: "Interface",
    description: "Interfaz UML («interface»).",
    engine: "UML_CLASS",
    icon: Component,
    tone: "sky",
    defaultData: () =>
      classDefaults("InterfaceName", "interface", {
        methods: [createUmlMethod({ name: "execute", isAbstract: true })],
      }),
  },
  {
    kind: "abstractClass",
    label: "Abstract Class",
    description: "Clase abstracta UML con nombre en cursiva.",
    engine: "UML_CLASS",
    icon: Layers,
    tone: "indigo",
    defaultData: () =>
      classDefaults("AbstractName", "abstractClass", {
        methods: [createUmlMethod({ name: "build", isAbstract: true })],
      }),
  },
  {
    kind: "enum",
    label: "Enum",
    description: "Enumeración UML heredada («enumeration»).",
    engine: "UML_CLASS",
    icon: Hash,
    tone: "amber",
    defaultData: () =>
      classDefaults("EnumName", "enum", {
        constants: [createUmlConstant({ name: "PENDING" }), createUmlConstant({ name: "DONE" })],
      }),
  },
  {
    kind: "enumeration",
    label: "Enumeration",
    description: "Enumeración UML («enumeration»).",
    engine: "UML_CLASS",
    icon: Hash,
    tone: "amber",
    defaultData: () =>
      classDefaults("EnumName", "enumeration", {
        constants: [createUmlConstant({ name: "PENDING" }), createUmlConstant({ name: "DONE" })],
      }),
  },
  {
    kind: "package",
    label: "Package",
    description: "Paquete UML que agrupa tipos.",
    engine: "UML_CLASS",
    icon: Package,
    tone: "slate",
    defaultData: () =>
      classDefaults("PackageName", "package", {
        compartments: { name: true, attributes: true, methods: false },
      }),
  },
  {
    kind: "centralTopic",
    label: "Central Topic",
    description: "Idea principal del mapa.",
    engine: "MIND_MAP",
    icon: Circle,
    tone: "indigo",
    defaultData: () => ({ label: "Tema central" }),
  },
  {
    kind: "topic",
    label: "Topic",
    description: "Rama de primer nivel.",
    engine: "MIND_MAP",
    icon: Waypoints,
    tone: "violet",
    defaultData: () => ({ label: "Tema" }),
  },
  {
    kind: "subtopic",
    label: "Subtopic",
    description: "Rama de segundo nivel.",
    engine: "MIND_MAP",
    icon: GitBranch,
    tone: "sky",
    defaultData: () => ({ label: "Subtema" }),
  },
  {
    kind: "generic",
    label: "Elemento",
    description: "Nodo genérico para diagramas heredados.",
    engine: "GENERIC",
    icon: Boxes,
    tone: "slate",
    defaultData: () => ({ label: "Elemento", kindLabel: "Elemento" }),
  },
  {
    kind: "cloudResource",
    label: "Cloud Resource",
    description: "Recurso de infraestructura cloud.",
    engine: "CLOUD_INFRASTRUCTURE",
    icon: Server,
    tone: "sky",
    defaultData: () => ({ label: "Cloud Resource", nodeType: "cloudResource" }),
  },
  {
    kind: "cloudBoundary",
    label: "Cloud Boundary",
    description: "Límite visual de cuenta, región, VPC o zona.",
    engine: "CLOUD_INFRASTRUCTURE",
    icon: Cloud,
    tone: "indigo",
    defaultData: () => ({ label: "Cloud Boundary", nodeType: "cloudBoundary" }),
  },
  {
    kind: "cloudGroup",
    label: "Cloud Group",
    description: "Agrupación lógica redimensionable.",
    engine: "CLOUD_INFRASTRUCTURE",
    icon: Layers,
    tone: "violet",
    defaultData: () => ({ label: "Cloud Group", nodeType: "cloudGroup" }),
  },
  {
    kind: "cloudConnector",
    label: "Cloud Connector",
    description: "Conector lógico para relaciones administrativas.",
    engine: "CLOUD_INFRASTRUCTURE",
    icon: Waypoints,
    tone: "amber",
    defaultData: () => ({ label: "Cloud Connector", nodeType: "cloudConnector" }),
  },
  ...ERD_NODE_DEFINITIONS.map((definition) => ({
    kind: definition.kind,
    label: definition.label,
    description: definition.description,
    engine: definition.engine,
    icon: definition.icon,
    tone: definition.tone,
    defaultData: () => erdDefaults(definition.kind),
  })),
]

const LEGACY_RELATION_DEFINITIONS: RelationDefinition[] = [
  {
    kind: "flow",
    label: "Flujo",
    description: "Conexión entre componentes.",
    engines: ["SOFTWARE_ARCHITECTURE", "GENERIC"],
    stroke: "#6366f1",
    strokeWidth: 1.8,
    markerEnd: "url(#dl-arrow-indigo)",
    labelBackground: "#eef2ff",
  },
  {
    kind: "mindMap",
    label: "Relationship",
    description: "Relación entre ideas del mapa.",
    engines: ["MIND_MAP"],
    stroke: "#8b5cf6",
    strokeWidth: 2,
    labelBackground: "#f5f3ff",
  },
]

export const RELATION_DEFINITIONS: RelationDefinition[] = [
  ...LEGACY_RELATION_DEFINITIONS,
  ...UML_RELATION_DEFINITIONS,
  ...CLOUD_RELATION_DEFINITIONS,
  ...ERD_RELATION_DEFINITIONS,
]

const NODE_MAP = new Map(NODE_DEFINITIONS.map((definition) => [definition.kind, definition]))
const RELATION_MAP = new Map(RELATION_DEFINITIONS.map((definition) => [definition.kind, definition]))

export const LEGACY_TO_ENGINE: Record<DiagramType, DiagramEngineType> = {
  architecture: "SOFTWARE_ARCHITECTURE",
  uml: "UML_CLASS",
  concept: "MIND_MAP",
  process: "GENERIC",
  database: "DATABASE_ERD",
  infrastructure: "CLOUD_INFRASTRUCTURE",
}

export function toEngineType(
  type: DiagramType,
  persistedEngine?: DiagramEngineType,
): DiagramEngineType {
  if (type === "database" && persistedEngine === "GENERIC") return "GENERIC"
  return LEGACY_TO_ENGINE[type] ?? "GENERIC"
}

export function getNodeDefinition(kind: DiagramNodeKind): NodeDefinition {
  const definition = NODE_MAP.get(kind)
  if (!definition) throw new Error(`Unknown node kind: ${kind}`)
  return definition
}

export function getRelationDefinition(kind: RelationKind): RelationDefinition {
  const definition = RELATION_MAP.get(kind)
  if (!definition) throw new Error(`Unknown relation kind: ${kind}`)
  return definition
}

export function getPaletteNodes(engine: DiagramEngineType): NodeDefinition[] {
  return NODE_DEFINITIONS.filter((definition) => definition.engine === engine)
}

export function getRelationsForEngine(engine: DiagramEngineType): RelationDefinition[] {
  return RELATION_DEFINITIONS.filter((definition) => definition.engines.includes(engine))
}

export function isNodeKind(value: string): value is DiagramNodeKind {
  return NODE_MAP.has(value as DiagramNodeKind)
}

export function isRelationKind(value: string): value is RelationKind {
  return RELATION_MAP.has(value as RelationKind)
}
