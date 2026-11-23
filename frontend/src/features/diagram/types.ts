import type { Edge, Node, Viewport, XYPosition } from "@xyflow/react"

import type {
  ErdEngine,
  ErdNodeKind,
  ErdNodeModel,
  ErdRelationModel,
} from "@/features/diagram/database/types"
import type { UmlClassModel, UmlRelationModel } from "@/features/diagram/uml/types"

export type DiagramEngineType =
  | "SOFTWARE_ARCHITECTURE"
  | "UML_CLASS"
  | "MIND_MAP"
  | "GENERIC"
  | "CLOUD_INFRASTRUCTURE"
  | "DATABASE_ERD"

export type ArchitectureNodeKind =
  | "apiGateway"
  | "microservice"
  | "database"
  | "externalApi"
  | "queue"
  | "server"
  | "cloudComponent"

export type UmlNodeKind =
  | "class"
  | "interface"
  | "abstractClass"
  | "enum"
  | "enumeration"
  | "package"
export type MindMapNodeKind = "centralTopic" | "topic" | "subtopic"
export type GenericNodeKind = "generic"

export type CloudNodeType =
  | "cloudResource"
  | "cloudBoundary"
  | "cloudGroup"
  | "cloudConnector"

export type DiagramNodeKind =
  | ArchitectureNodeKind
  | UmlNodeKind
  | MindMapNodeKind
  | GenericNodeKind
  | CloudNodeType
  | ErdNodeKind

export type CloudProvider = "AWS" | "GOOGLE_CLOUD" | "AZURE" | "GENERIC_INFRASTRUCTURE"

export type CloudCategory =
  | "COMPUTE"
  | "NETWORKING"
  | "LOAD_BALANCING"
  | "STORAGE"
  | "DATABASES"
  | "INTEGRATION"
  | "SECURITY"
  | "MONITORING"
  | "BOUNDARIES"
  | "LOGICAL"

export type CloudRelationCategory = "network" | "communication" | "management"
export type CloudServiceStatus = "running" | "stopped" | "warning" | "unknown"

export interface CloudNodeSize {
  width: number
  height: number
}

export type RelationKind =
  | "flow"
  | "inheritance"
  | "implementation"
  | "association"
  | "aggregation"
  | "composition"
  | "dependency"
  | "mindMap"
  | "https"
  | "http"
  | "tcp"
  | "udp"
  | "grpc"
  | "amqp"
  | "jdbc"
  | "websocket"
  | "pubsub"
  | "messageQueue"
  | "privateNetwork"
  | "vpn"
  | "synchronization"
  | "asyncCommunication"
  | "management"
  | "logicalGroup"
  | "oneToOne"
  | "oneToMany"
  | "manyToOne"
  | "manyToMany"
  | "identifying"
  | "nonIdentifying"

export interface DiagramMember {
  id: string
  text: string
}

export interface DiagramNodeData extends Record<string, unknown> {
  label: string
  description?: string
  attributes?: DiagramMember[]
  methods?: DiagramMember[]
  stereotype?: string
  kindLabel?: string

  provider?: CloudProvider
  serviceId?: string
  nodeType?: CloudNodeType
  customName?: string
  status?: CloudServiceStatus
  summary?: string
  properties?: Record<string, string | number | boolean | string[]>
  size?: CloudNodeSize
  parentId?: string | null
  groupIds?: string[]
  collapsed?: boolean
  instanceCount?: number
  iconPath?: string

  uml?: UmlClassModel
  erd?: ErdNodeModel
}

export interface DiagramEdgeData extends Record<string, unknown> {
  relation: RelationKind
  label?: string
  animated?: boolean
  relationCategory?: CloudRelationCategory
  protocol?: string
  port?: string | number
  direction?: "unidirectional" | "bidirectional"
  lineStyle?: "solid" | "dashed" | "dotted"
  color?: string

  uml?: UmlRelationModel
  erd?: ErdRelationModel
}

export type DiagramEdgeType = "relation" | "erdRelation"

export type DiagramNode = Node<DiagramNodeData, DiagramNodeKind>
export type DiagramEdge = Edge<DiagramEdgeData, DiagramEdgeType>

export interface DiagramSnapshot {
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  viewport: Viewport | null
}

export interface PersistedDiagram {
  version: 1
  schemaVersion: number
  id: string
  engine: DiagramEngineType
  name: string
  createdAt: string
  updatedAt: string
  savedAt: string
  metadata?: {
    erdEngine?: ErdEngine
  }
  snapshot: DiagramSnapshot
}

export interface ConnectionDraft {
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

export type { Viewport, XYPosition }
