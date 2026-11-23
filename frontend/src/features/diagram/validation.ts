import {
  getRelationDefinition,
  getNodeDefinition,
  isNodeKind,
  isRelationKind,
} from "@/features/diagram/catalog"
import { validateCloudConnection, validateCloudDiagram } from "@/features/diagram/cloud/validation"
import { validateErdConnection, validateErdDiagram } from "@/features/diagram/database/validation"
import { validateUmlConnection, validateUmlDiagram } from "@/features/diagram/uml/validation"
import type {
  ConnectionDraft,
  DiagramEdge,
  DiagramEngineType,
  DiagramNode,
  DiagramSnapshot,
} from "@/features/diagram/types"

function hasSameConnection(edge: DiagramEdge, connection: ConnectionDraft): boolean {
  return (
    edge.source === connection.source &&
    edge.target === connection.target &&
    (edge.sourceHandle ?? null) === (connection.sourceHandle ?? null) &&
    (edge.targetHandle ?? null) === (connection.targetHandle ?? null)
  )
}

export function validateConnection(
  connection: ConnectionDraft,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  engine: DiagramEngineType,
  relation?: string,
): string | null {
  if (!connection.source || !connection.target) return "La conexión necesita origen y destino."
  if (connection.source === connection.target) return "Un nodo no puede conectarse a sí mismo."

  const source = nodes.find((node) => node.id === connection.source)
  const target = nodes.find((node) => node.id === connection.target)
  if (!source || !target) return "La conexión hace referencia a un nodo inexistente."

  if (edges.some((edge) => hasSameConnection(edge, connection))) {
    return "Esa conexión ya existe."
  }

  if (engine === "CLOUD_INFRASTRUCTURE") {
    return validateCloudConnection(connection, nodes, edges, "https")
  }

  if (engine === "UML_CLASS") {
    return validateUmlConnection(connection, nodes, relation ?? "association")
  }

  if (engine === "DATABASE_ERD") {
    return validateErdConnection(connection, nodes, edges, relation ?? "oneToMany")
  }

  if (engine === "MIND_MAP") {
    if (source.type === "centralTopic" && target.type === "centralTopic") {
      return "Solo puede existir un tema central."
    }
    if (target.type === "centralTopic") {
      return "El tema central no puede ser destino de una conexión."
    }
    if (source.type === "subtopic" && target.type === "subtopic") {
      return "Un subtema no puede conectarse a otro subtema."
    }
  }

  return null
}

export function isRelationAllowed(relation: string, engine: DiagramEngineType): boolean {
  if (!isRelationKind(relation)) return false
  return getRelationDefinition(relation).engines.includes(engine)
}

export function validateDiagram(snapshot: DiagramSnapshot, engine: DiagramEngineType): string[] {
  const errors: string[] = []
  const nodeIds = new Set<string>()
  const edgeIds = new Set<string>()

  if (engine === "CLOUD_INFRASTRUCTURE") {
    return validateCloudDiagram(snapshot)
  }

  if (engine === "UML_CLASS") {
    return validateUmlDiagram(snapshot)
  }

  if (engine === "DATABASE_ERD") {
    return validateErdDiagram(snapshot)
  }

  for (const node of snapshot.nodes) {
    if (nodeIds.has(node.id)) errors.push(`ID de nodo duplicado: ${node.id}`)
    nodeIds.add(node.id)

    if (!node.type || !isNodeKind(node.type)) {
      errors.push(`Tipo de nodo desconocido: ${node.type ?? "sin tipo"}`)
      continue
    }
    if (!node.data.label.trim()) errors.push(`El nodo ${node.id} necesita un nombre.`)
    if (getNodeDefinition(node.type).engine !== engine && engine !== "GENERIC") {
      errors.push(`El nodo ${node.id} no pertenece a este tipo de diagrama.`)
    }
    if (node.position.x === undefined || node.position.y === undefined) {
      errors.push(`El nodo ${node.id} no tiene posición.`)
    }
  }

  for (const edge of snapshot.edges) {
    if (edgeIds.has(edge.id)) errors.push(`ID de conexión duplicado: ${edge.id}`)
    edgeIds.add(edge.id)

    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      errors.push(`La conexión ${edge.id} referencia nodos inexistentes.`)
    }
    const relation = edge.data?.relation
    if (!relation || !isRelationAllowed(relation, engine)) {
      errors.push(`La conexión ${edge.id} usa una relación no permitida.`)
    }
  }

  if (engine === "MIND_MAP") {
    const central = snapshot.nodes.filter((node) => node.type === "centralTopic")
    if (snapshot.nodes.length > 0 && central.length === 0) {
      errors.push("El mapa mental necesita un tema central.")
    }
    if (central.length > 1) errors.push("Solo puede existir un tema central.")
  }

  return errors
}
