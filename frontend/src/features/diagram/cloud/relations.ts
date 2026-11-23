import type { CloudRelationCategory, RelationKind } from "@/features/diagram/types"

export interface CloudRelationDefinition {
  kind: RelationKind
  label: string
  description: string
  engines: ("CLOUD_INFRASTRUCTURE")[]
  stroke: string
  strokeWidth: number
  dashArray?: string
  markerEnd?: string
  animated?: boolean
  labelBackground: string
  relationCategory: CloudRelationCategory
  protocol?: string
}

function relation(
  kind: RelationKind,
  label: string,
  description: string,
  relationCategory: CloudRelationCategory,
  stroke: string,
  options: Partial<CloudRelationDefinition> = {},
): CloudRelationDefinition {
  return {
    kind,
    label,
    description,
    engines: ["CLOUD_INFRASTRUCTURE"],
    stroke,
    strokeWidth: 1.8,
    markerEnd: "url(#dl-arrow-indigo)",
    labelBackground: "#f8fafc",
    relationCategory,
    ...options,
  }
}

export const CLOUD_RELATION_DEFINITIONS: CloudRelationDefinition[] = [
  relation("https", "HTTPS", "Tráfico web cifrado.", "communication", "#2563eb", { protocol: "HTTPS" }),
  relation("http", "HTTP", "Tráfico web simple.", "communication", "#0ea5e9", { protocol: "HTTP" }),
  relation("tcp", "TCP", "Conexión orientada a conexión.", "network", "#4f46e5", { protocol: "TCP", dashArray: undefined }),
  relation("udp", "UDP", "Tráfico datagrama.", "network", "#6366f1", { protocol: "UDP", dashArray: "7 4" }),
  relation("grpc", "gRPC", "Llamadas RPC de alto rendimiento.", "communication", "#7c3aed", { protocol: "gRPC" }),
  relation("amqp", "AMQP", "Mensajería avanzada.", "communication", "#d97706", { protocol: "AMQP", dashArray: "6 4" }),
  relation("jdbc", "JDBC", "Conexión a base de datos.", "communication", "#059669", { protocol: "JDBC" }),
  relation("websocket", "WebSocket", "Canal bidireccional persistente.", "communication", "#0284c7", { protocol: "WS", dashArray: "5 4" }),
  relation("pubsub", "Pub/Sub", "Publicación y suscripción de eventos.", "communication", "#8b5cf6", { protocol: "Pub/Sub", dashArray: "8 4" }),
  relation("messageQueue", "Message Queue", "Cola de mensajes asíncrona.", "communication", "#b45309", { protocol: "AMQP", dashArray: "6 5" }),
  relation("privateNetwork", "Private Network", "Comunicación dentro de una red privada.", "network", "#475569", { protocol: "Private IP" }),
  relation("vpn", "VPN", "Túnel cifrado entre redes.", "network", "#64748b", { protocol: "VPN", dashArray: "6 4" }),
  relation("synchronization", "Synchronization", "Sincronización de estado.", "communication", "#0f766e", { protocol: "Sync", dashArray: "2 4" }),
  relation("asyncCommunication", "Async Communication", "Comunicación asíncrona.", "communication", "#c026d3", { protocol: "Async", dashArray: "9 5" }),
  relation("management", "Management", "Relación administrativa multi-zona.", "management", "#f59e0b", { protocol: "Management", dashArray: "2 5", markerEnd: "url(#dl-arrow-amber)" }),
  relation("logicalGroup", "Logical Group", "Agrupación lógica independiente de la jerarquía espacial.", "management", "#a855f7", { protocol: "Logical", dashArray: "4 4", markerEnd: "url(#dl-arrow-violet)" }),
]

export const CLOUD_RELATION_MAP = new Map(
  CLOUD_RELATION_DEFINITIONS.map((definition) => [definition.kind, definition]),
)
