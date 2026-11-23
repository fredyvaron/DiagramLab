import {
  getNodeDefinition,
  getRelationDefinition,
  isNodeKind,
  isRelationKind,
} from "@/features/diagram/catalog"
import type {
  ConnectionDraft,
  DiagramEdge,
  DiagramEngineType,
  DiagramMember,
  DiagramNode,
  DiagramNodeData,
  DiagramNodeKind,
  DiagramSnapshot,
  RelationKind,
} from "@/features/diagram/types"
import { createAwsHaTemplate } from "@/features/diagram/cloud/factories"
import { createErdSeed } from "@/features/diagram/database/factories"
import { createUmlSeed } from "@/features/diagram/uml/factories"
import type { XYPosition } from "@xyflow/react"

export function createId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

export function createMember(text: string): DiagramMember {
  return { id: createId("member"), text }
}

export function createNode(
  kind: DiagramNodeKind,
  position: XYPosition,
  overrides: Partial<DiagramNodeData> = {},
): DiagramNode {
  const definition = getNodeDefinition(kind)
  return {
    id: createId(`node-${kind}`),
    type: kind,
    position,
    data: { ...definition.defaultData(), ...overrides },
  }
}

export function createEdge(
  connection: ConnectionDraft,
  relation: RelationKind,
  label?: string,
): DiagramEdge {
  const definition = getRelationDefinition(relation)
  return {
    id: createId("edge"),
    type: "relation",
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? undefined,
    targetHandle: connection.targetHandle ?? undefined,
    data: {
      relation,
      label: label ?? "",
      animated: definition.animated ?? false,
    },
  }
}

function node(
  id: string,
  kind: DiagramNodeKind,
  x: number,
  y: number,
  data: Partial<DiagramNodeData> = {},
): DiagramNode {
  const definition = getNodeDefinition(kind)
  return {
    id,
    type: kind,
    position: { x, y },
    data: { ...definition.defaultData(), ...data },
  }
}

function edge(
  id: string,
  source: string,
  target: string,
  relation: RelationKind,
  label = "",
): DiagramEdge {
  return {
    id,
    type: "relation",
    source,
    target,
    data: { relation, label, animated: false },
  }
}

function seedArchitecture(): DiagramSnapshot {
  return {
    viewport: null,
    nodes: [
      node("arch-client", "externalApi", 40, 200, { label: "Web Client" }),
      node("arch-gateway", "apiGateway", 300, 190),
      node("arch-orders", "microservice", 580, 90, { label: "Orders Service" }),
      node("arch-users", "microservice", 580, 290, { label: "Users Service" }),
      node("arch-queue", "queue", 850, 190),
      node("arch-db", "database", 1120, 190),
      node("arch-cloud", "cloudComponent", 850, 390, { label: "Object Storage" }),
    ],
    edges: [
      edge("arch-edge-1", "arch-client", "arch-gateway", "flow", "HTTPS"),
      edge("arch-edge-2", "arch-gateway", "arch-orders", "flow"),
      edge("arch-edge-3", "arch-gateway", "arch-users", "flow"),
      edge("arch-edge-4", "arch-orders", "arch-queue", "flow", "publish"),
      edge("arch-edge-5", "arch-queue", "arch-db", "flow", "consume"),
      edge("arch-edge-6", "arch-users", "arch-cloud", "flow"),
    ],
  }
}

function seedMindMap(): DiagramSnapshot {
  return {
    viewport: null,
    nodes: [
      node("mind-root", "centralTopic", 480, 240, { label: "Nuevo producto" }),
      node("mind-users", "topic", 180, 80, { label: "Usuarios" }),
      node("mind-tech", "topic", 180, 400, { label: "Tecnología" }),
      node("mind-users-1", "subtopic", -100, 30, { label: "Personas" }),
      node("mind-users-2", "subtopic", -100, 140, { label: "Permisos" }),
      node("mind-tech-1", "subtopic", -100, 370, { label: "Stack" }),
    ],
    edges: [
      edge("mind-edge-1", "mind-root", "mind-users", "mindMap", "quién"),
      edge("mind-edge-2", "mind-root", "mind-tech", "mindMap", "cómo"),
      edge("mind-edge-3", "mind-users", "mind-users-1", "mindMap", "segmentos"),
      edge("mind-edge-4", "mind-users", "mind-users-2", "mindMap"),
      edge("mind-edge-5", "mind-tech", "mind-tech-1", "mindMap", "base"),
    ],
  }
}

function seedGeneric(): DiagramSnapshot {
  return {
    viewport: null,
    nodes: [
      node("gen-1", "generic", 40, 160, { label: "Entrada" }),
      node("gen-2", "generic", 300, 80, { label: "Proceso" }),
      node("gen-3", "generic", 300, 260, { label: "Validación" }),
      node("gen-4", "generic", 580, 160, { label: "Salida" }),
    ],
    edges: [
      edge("gen-edge-1", "gen-1", "gen-2", "flow"),
      edge("gen-edge-2", "gen-1", "gen-3", "flow"),
      edge("gen-edge-3", "gen-2", "gen-4", "flow"),
      edge("gen-edge-4", "gen-3", "gen-4", "flow"),
    ],
  }
}

export function createSeedDiagram(engine: DiagramEngineType): DiagramSnapshot {
  switch (engine) {
    case "SOFTWARE_ARCHITECTURE":
      return seedArchitecture()
    case "UML_CLASS":
      return createUmlSeed()
    case "MIND_MAP":
      return seedMindMap()
    case "GENERIC":
      return seedGeneric()
    case "CLOUD_INFRASTRUCTURE":
      return createAwsHaTemplate()
    case "DATABASE_ERD":
      return createErdSeed()
  }
}

export function isKnownNodeKind(value: string): boolean {
  return isNodeKind(value)
}

export function isKnownRelationKind(value: string): boolean {
  return isRelationKind(value)
}
