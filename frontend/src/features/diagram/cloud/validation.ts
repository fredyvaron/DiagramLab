import {
  getCloudServiceDefinition,
  tryGetCloudServiceDefinition,
} from "@/features/diagram/cloud/catalog"
import { getPropertySchema } from "@/features/diagram/cloud/propertySchemas"
import { CLOUD_RELATION_MAP } from "@/features/diagram/cloud/relations"
import type {
  CloudPropertyValue,
  CloudServiceCapability,
} from "@/features/diagram/cloud/types"
import type {
  ConnectionDraft,
  DiagramEdge,
  DiagramNode,
  DiagramSnapshot,
  RelationKind,
} from "@/features/diagram/types"

function capabilitiesOf(node: DiagramNode): CloudServiceCapability[] {
  const definition = tryGetCloudServiceDefinition(node.data.serviceId)
  return definition?.capabilities ?? []
}

function hasAnyCapability(node: DiagramNode, capabilities: CloudServiceCapability[]): boolean {
  const nodeCapabilities = capabilitiesOf(node)
  return capabilities.some((capability) => nodeCapabilities.includes(capability))
}

function hasSameConnection(edge: DiagramEdge, connection: ConnectionDraft): boolean {
  return (
    edge.source === connection.source &&
    edge.target === connection.target &&
    (edge.sourceHandle ?? null) === (connection.sourceHandle ?? null) &&
    (edge.targetHandle ?? null) === (connection.targetHandle ?? null)
  )
}

export function validateCloudConnection(
  connection: ConnectionDraft,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  relation: RelationKind = "https",
): string | null {
  if (edges.some((edge) => hasSameConnection(edge, connection))) {
    return "Esa conexión ya existe."
  }

  const source = nodes.find((node) => node.id === connection.source)
  const target = nodes.find((node) => node.id === connection.target)
  if (!source || !target) return "La conexión hace referencia a un nodo inexistente."

  const sourceDefinition = tryGetCloudServiceDefinition(source.data.serviceId)
  const targetDefinition = tryGetCloudServiceDefinition(target.data.serviceId)
  if (!sourceDefinition || !targetDefinition) {
    return "Uno de los nodos usa un service ID no registrado en el catálogo cloud."
  }

  const relationDefinition = CLOUD_RELATION_MAP.get(relation)
  if (!relationDefinition) return "Tipo de relación cloud no válido."

  const sourceCanManage = hasAnyCapability(source, ["managedGroup", "connector"])
  const targetCanManage = hasAnyCapability(target, ["managedGroup", "connector"])

  if (relationDefinition.relationCategory === "management") {
    if (!sourceCanManage && !targetCanManage) {
      return "Las relaciones de administración requieren un grupo administrado o un conector lógico."
    }
    return null
  }

  if (relation === "privateNetwork" || relation === "vpn") {
    if (!hasAnyCapability(source, ["network", "boundary", "instance", "loadBalancer"]) ||
        !hasAnyCapability(target, ["network", "boundary", "instance", "loadBalancer"])) {
      return "Las relaciones de red requieren nodos de red, instancias o balanceadores."
    }
    return null
  }

  if (relation === "jdbc") {
    if (!hasAnyCapability(source, ["database"]) && !hasAnyCapability(target, ["database"])) {
      return "JDBC solo se permite entre una aplicación y una base de datos."
    }
    return null
  }

  if (relation === "pubsub" || relation === "messageQueue" || relation === "amqp" || relation === "asyncCommunication") {
    if (!hasAnyCapability(source, ["queue", "integration"]) && !hasAnyCapability(target, ["queue", "integration"])) {
      return "La mensajería requiere una cola o un componente de integración."
    }
    return null
  }

  if (relation === "https" || relation === "http" || relation === "grpc" || relation === "websocket") {
    if (!hasAnyCapability(source, ["compute", "container", "serverless", "loadBalancer", "integration"]) &&
        !hasAnyCapability(target, ["compute", "container", "serverless", "loadBalancer", "integration"])) {
      return "Las relaciones web requieren cómputo, contenedores o un balanceador."
    }
    return null
  }

  if (relation === "tcp" || relation === "udp") {
    if (!hasAnyCapability(source, ["compute", "network", "loadBalancer", "database"]) &&
        !hasAnyCapability(target, ["compute", "network", "loadBalancer", "database"])) {
      return "Las relaciones TCP/UDP requieren cómputo, red o balanceadores."
    }
  }

  return null
}

export function validateCloudProperties(
  serviceId: string,
  properties: Record<string, CloudPropertyValue>,
): string[] {
  const definition = tryGetCloudServiceDefinition(serviceId)
  if (!definition) return [`Service ID desconocido: ${serviceId}`]

  const errors: string[] = []
  for (const field of getPropertySchema(definition.propertySchemaId).fields) {
    const value = properties[field.key]
    const empty =
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "") ||
      (Array.isArray(value) && value.length === 0)

    if (field.required && empty) {
      errors.push(`El campo ${field.label} es obligatorio.`)
      continue
    }
    if (empty) continue

    if (field.type === "number") {
      const numeric = typeof value === "number" ? value : Number(value)
      if (!Number.isFinite(numeric)) {
        errors.push(`El campo ${field.label} debe ser numérico.`)
      } else {
        if (field.min !== undefined && numeric < field.min) {
          errors.push(`El campo ${field.label} debe ser mayor o igual a ${field.min}.`)
        }
        if (field.max !== undefined && numeric > field.max) {
          errors.push(`El campo ${field.label} debe ser menor o igual a ${field.max}.`)
        }
      }
    }

    if (field.type === "select" && field.options && !field.options.includes(String(value))) {
      errors.push(`El campo ${field.label} tiene un valor no permitido.`)
    }

    if (field.type === "tags" && !Array.isArray(value)) {
      errors.push(`El campo ${field.label} debe ser una lista de valores.`)
    }
  }

  return errors
}

export function validateCloudDiagram(snapshot: DiagramSnapshot): string[] {
  const errors: string[] = []
  const nodeIds = new Set(snapshot.nodes.map((node) => node.id))
  const seenNodeIds = new Set<string>()
  const edgeIds = new Set<string>()

  for (const node of snapshot.nodes) {
    if (seenNodeIds.has(node.id)) errors.push(`ID de nodo duplicado: ${node.id}`)
    seenNodeIds.add(node.id)

    const serviceId = node.data.serviceId
    if (!serviceId) {
      errors.push(`El nodo ${node.id} no tiene service ID estable.`)
      continue
    }

    const definition = tryGetCloudServiceDefinition(serviceId)
    if (!definition) {
      errors.push(`Service ID desconocido: ${serviceId}`)
      continue
    }

    if (node.data.provider && definition.provider !== "GENERIC_INFRASTRUCTURE" && node.data.provider !== definition.provider) {
      errors.push(`El proveedor del nodo ${node.id} no coincide con su service ID.`)
    }
    if (node.data.nodeType && node.data.nodeType !== definition.nodeType) {
      errors.push(`El tipo visual del nodo ${node.id} no coincide con su service ID.`)
    }
    if (!node.data.label.trim()) {
      errors.push(`El nodo ${node.id} necesita un nombre.`)
    }
    for (const error of validateCloudProperties(
      serviceId,
      node.data.properties ?? ({} as Record<string, CloudPropertyValue>),
    )) {
      errors.push(`${node.id}: ${error}`)
    }
    if (node.data.parentId && !nodeIds.has(node.data.parentId)) {
      errors.push(`El nodo ${node.id} referencia un padre inexistente.`)
    }
    for (const groupId of node.data.groupIds ?? []) {
      if (!nodeIds.has(groupId)) errors.push(`El nodo ${node.id} referencia un grupo inexistente.`)
    }
  }

  for (const edge of snapshot.edges) {
    if (edgeIds.has(edge.id)) errors.push(`ID de conexión duplicado: ${edge.id}`)
    edgeIds.add(edge.id)
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      errors.push(`La conexión ${edge.id} referencia nodos inexistentes.`)
      continue
    }
    const relation = edge.data?.relation
    if (!relation || !CLOUD_RELATION_MAP.has(relation)) {
      errors.push(`La conexión ${edge.id} usa una relación cloud no válida.`)
    }
  }

  return errors
}

export function getCloudServiceCapabilities(serviceId: string): CloudServiceCapability[] {
  return getCloudServiceDefinition(serviceId).capabilities
}
