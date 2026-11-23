import { tryGetCloudServiceDefinition } from "@/features/diagram/cloud/catalog"
import type { CloudPropertyValue, CloudServiceCapability } from "@/features/diagram/cloud/types"
import type {
  DiagramEdge,
  DiagramEngineType,
  DiagramNode,
  DiagramSnapshot,
} from "@/features/diagram/types"

export interface ReviewFinding {
  id: string
  severity: "critical" | "warning" | "info"
  title: string
  detail: string
  nodeId?: string
}

type Severity = ReviewFinding["severity"]

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

function nodeName(node: DiagramNode): string {
  return node.data.customName?.trim() || node.data.label?.trim() || node.id
}

function propertiesOf(node: DiagramNode): Record<string, CloudPropertyValue> {
  return node.data.properties ?? {}
}

function textValue(value: CloudPropertyValue | undefined): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed || null
}

function isTrue(value: CloudPropertyValue | undefined): boolean {
  if (typeof value === "boolean") return value
  if (typeof value !== "string") return false
  return ["true", "yes", "1", "si"].includes(value.trim().toLowerCase())
}

function isFalse(value: CloudPropertyValue | undefined): boolean {
  if (typeof value === "boolean") return !value
  if (typeof value !== "string") return false
  return ["false", "no", "0"].includes(value.trim().toLowerCase())
}

function capabilitiesOf(node: DiagramNode): CloudServiceCapability[] {
  return tryGetCloudServiceDefinition(node.data.serviceId)?.capabilities ?? []
}

function hasCapability(node: DiagramNode, capability: CloudServiceCapability): boolean {
  return capabilitiesOf(node).includes(capability)
}

function isVisualNode(node: DiagramNode): boolean {
  const capabilities = capabilitiesOf(node)
  return capabilities.includes("boundary") || capabilities.includes("connector")
}

function ancestorIds(node: DiagramNode, byId: Map<string, DiagramNode>): string[] {
  const result: string[] = []
  const visited = new Set<string>([node.id])
  const queue: string[] = []
  if (node.parentId) queue.push(node.parentId)
  queue.push(...[...(node.data.groupIds ?? [])].sort(compareStrings))

  while (queue.length > 0) {
    const current = queue.shift()!
    if (visited.has(current)) continue
    visited.add(current)
    result.push(current)
    const ancestor = byId.get(current)
    if (!ancestor) continue
    if (ancestor.parentId) queue.push(ancestor.parentId)
    queue.push(...[...(ancestor.data.groupIds ?? [])].sort(compareStrings))
  }
  return result
}

function connectedNodes(
  nodeId: string,
  edges: DiagramEdge[],
  byId: Map<string, DiagramNode>,
): DiagramNode[] {
  const result: DiagramNode[] = []
  for (const edge of edges) {
    const otherId = edge.source === nodeId ? edge.target : edge.target === nodeId ? edge.source : null
    if (!otherId) continue
    const other = byId.get(otherId)
    if (other) result.push(other)
  }
  return result
}

function finding(
  id: string,
  severity: Severity,
  title: string,
  detail: string,
  nodeId?: string,
): ReviewFinding {
  return { id, severity, title, detail, ...(nodeId ? { nodeId } : {}) }
}

function reviewCloudDiagram(
  findings: ReviewFinding[],
  snapshot: DiagramSnapshot,
  nodes: DiagramNode[],
  byId: Map<string, DiagramNode>,
): void {
  for (const node of nodes) {
    if (!node.data.serviceId) continue
    const name = nodeName(node)
    const properties = propertiesOf(node)
    const capabilities = capabilitiesOf(node)
    const ancestors = ancestorIds(node, byId)
      .map((ancestorId) => byId.get(ancestorId))
      .filter((ancestor): ancestor is DiagramNode => ancestor !== undefined)
    const connected = connectedNodes(node.id, snapshot.edges, byId)

    if (capabilities.includes("database")) {
      const redundant =
        isTrue(properties.highAvailability) ||
        isTrue(properties.multiAz) ||
        isTrue(properties.clustered) ||
        (node.data.instanceCount ?? 0) > 1
      if (!redundant) {
        findings.push(
          finding(
            "cloud-database-no-ha",
            "critical",
            "Base de datos sin alta disponibilidad",
            `${name} no declara réplicas, multi-AZ ni agrupamiento. Configura alta disponibilidad o un clúster con conmutación por error antes de llevar la arquitectura a producción.`,
            node.id,
          ),
        )
      }

      const exposed =
        isTrue(properties.publiclyAccessible) ||
        isTrue(properties.public) ||
        properties.exposure === "public" ||
        textValue(properties.publicIp) !== null
      if (exposed) {
        const protectedByNetwork =
          connected.some((other) => hasCapability(other, "security")) ||
          ancestors.some((other) => hasCapability(other, "security")) ||
          textValue(properties.securityGroupId) !== null ||
          textValue(properties.vpcId) !== null ||
          textValue(properties.subnetId) !== null
        if (!protectedByNetwork) {
          findings.push(
            finding(
              "cloud-database-exposed",
              "critical",
              "Base de datos expuesta sin control de red",
              `${name} permite acceso público y no tiene un security group, firewall o red privada asociada. Coloca la base de datos en una subred privada y restringe el acceso con un grupo de seguridad.`,
              node.id,
            ),
          )
        }
      }
    }

    if (
      capabilities.includes("instance") &&
      node.data.serviceId !== "generic.logical.instance-template"
    ) {
      const managed =
        ancestors.some((ancestor) => hasCapability(ancestor, "managedGroup")) ||
        connected.some((other) => hasCapability(other, "managedGroup"))
      const balanced = connected.some((other) => hasCapability(other, "loadBalancer"))
      if (!managed && !balanced) {
        findings.push(
          finding(
            "cloud-single-instance-no-lb",
            "warning",
            "Instancia única sin balanceador",
            `${name} es una instancia aislada: un fallo del nodo dejaría el servicio sin capacidad. Añade un balanceador de carga o un grupo administrado con varias instancias.`,
            node.id,
          ),
        )
      }
    }

    if (capabilities.includes("loadBalancer")) {
      const hasHealthCheck =
        textValue(properties.healthCheck) !== null ||
        connected.some((other) => hasCapability(other, "healthCheck")) ||
        ancestors.some((other) => hasCapability(other, "healthCheck"))
      if (!hasHealthCheck) {
        findings.push(
          finding(
            "cloud-lb-no-health-check",
            "warning",
            "Balanceador sin comprobación de salud",
            `${name} distribuye tráfico sin una comprobación de salud configurada. Define una sonda HTTP/TCP y asociala al grupo de destinos para retirar backends caídos.`,
            node.id,
          ),
        )
      }
    }

    if (capabilities.includes("storage")) {
      if (properties.encrypted === undefined || isFalse(properties.encrypted)) {
        findings.push(
          finding(
            "cloud-storage-unencrypted",
            "warning",
            "Almacenamiento sin cifrado confirmado",
            `${name} no tiene el cifrado activado explícitamente. Activa el cifrado en reposo del bucket o volumen y documenta la gestión de claves.`,
            node.id,
          ),
        )
      }
    }

    if (!isVisualNode(node)) {
      const hasRegion =
        textValue(properties.region) !== null ||
        textValue(properties.zone) !== null ||
        textValue(properties.availabilityZone) !== null ||
        ancestors.some((ancestor) => {
          const ancestorProperties = propertiesOf(ancestor)
          return (
            textValue(ancestorProperties.region) !== null ||
            textValue(ancestorProperties.zone) !== null ||
            textValue(ancestorProperties.availabilityZone) !== null
          )
        })
      if (!hasRegion) {
        findings.push(
          finding(
            "cloud-resource-no-region",
            "warning",
            "Recurso cloud sin región",
            `${name} no especifica región ni zona, tampoco hereda un límite regional. Asigna una región al recurso o ubícalo dentro de un límite de región.`,
            node.id,
          ),
        )
      }
    }
  }
}

function reviewErdDiagram(
  findings: ReviewFinding[],
  snapshot: DiagramSnapshot,
  byId: Map<string, DiagramNode>,
): void {
  const edges = [...snapshot.edges].sort((left, right) => compareStrings(left.id, right.id))
  for (const edge of edges) {
    const relation = edge.data?.erd
    if (!relation) continue
    const source = byId.get(edge.source)
    const target = byId.get(edge.target)
    const columnIsForeignKey =
      (source?.data.erd?.columns ?? []).some(
        (column) => column.id === relation.sourceColumnId && column.foreignKey,
      ) ||
      (target?.data.erd?.columns ?? []).some(
        (column) => column.id === relation.targetColumnId && column.foreignKey,
      )
    if (relation.foreignKey && columnIsForeignKey) continue

    findings.push(
      finding(
        "erd-fk-missing",
        "warning",
        "Relación ERD sin clave foránea marcada",
        `La relación ${edge.id} entre ${source ? nodeName(source) : edge.source} y ${
          target ? nodeName(target) : edge.target
        } no declara una FK válida. Marca la relación como clave foránea y selecciona la columna que la implementa.`,
        target?.id,
      ),
    )
  }

  for (const node of [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))) {
    const model = node.data.erd
    if (!model) continue
    for (const column of model.columns) {
      if (column.dataType.trim()) continue
      findings.push(
        finding(
          "erd-column-no-type",
          "warning",
          "Columna ERD sin tipo de dato",
          `La columna ${column.name || "sin nombre"} de ${nodeName(node)} no tiene tipo de dato. Asigna un tipo compatible con el motor para poder generar el DDL.`,
          node.id,
        ),
      )
    }
  }
}

function reviewUmlDiagram(findings: ReviewFinding[], snapshot: DiagramSnapshot): void {
  const classKinds = new Set(["class", "abstractClass", "interface"])
  for (const node of [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))) {
    const model = node.data.uml
    if (!model || !classKinds.has(model.kind)) continue
    if (model.attributes.length > 0) continue
    findings.push(
      finding(
        "uml-class-no-attributes",
        "info",
        "Clase UML sin atributos",
        `${nodeName(node)} no define atributos. Añade las propiedades principales de la clase para que el modelo represente su estado y permita generar código útil.`,
        node.id,
      ),
    )
  }
}

function reviewOrphanNodes(
  findings: ReviewFinding[],
  snapshot: DiagramSnapshot,
  engine: DiagramEngineType,
): void {
  const connected = new Set<string>()
  for (const edge of snapshot.edges) {
    connected.add(edge.source)
    connected.add(edge.target)
  }
  const children = new Set<string>()
  for (const node of snapshot.nodes) {
    if (node.parentId) children.add(node.parentId)
    for (const groupId of node.data.groupIds ?? []) children.add(groupId)
  }

  const scope =
    engine === "CLOUD_INFRASTRUCTURE"
      ? "ni pertenece a un grupo o jerarquía"
      : "ni está contenido en otro elemento"

  for (const node of [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))) {
    if (connected.has(node.id)) continue
    const hasContainer =
      Boolean(node.parentId) ||
      (node.data.groupIds?.length ?? 0) > 0 ||
      children.has(node.id) ||
      (node.data.uml?.containedTypes.length ?? 0) > 0
    if (hasContainer) continue

    findings.push(
      finding(
        "orphan-node",
        "info",
        "Nodo huérfano sin conexiones",
        `${nodeName(node)} no tiene conexiones ${scope}. Conéctalo con el resto del modelo o elimínalo si ya no aporta información.`,
        node.id,
      ),
    )
  }
}

/**
 * Auditoría determinista de arquitectura. Cada regla devuelve recomendaciones
 * accionables y los hallazgos se ordenan por severidad e identificador.
 */
export function reviewArchitecture(
  snapshot: DiagramSnapshot,
  engine: DiagramEngineType,
): ReviewFinding[] {
  const findings: ReviewFinding[] = []
  const nodes = [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))
  const byId = new Map(nodes.map((node) => [node.id, node]))

  if (engine === "CLOUD_INFRASTRUCTURE") {
    reviewCloudDiagram(findings, snapshot, nodes, byId)
  } else if (engine === "DATABASE_ERD") {
    reviewErdDiagram(findings, snapshot, byId)
  } else if (engine === "UML_CLASS") {
    reviewUmlDiagram(findings, snapshot)
  }

  reviewOrphanNodes(findings, snapshot, engine)

  return findings.sort(
    (left, right) =>
      SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity] ||
      compareStrings(left.id, right.id) ||
      compareStrings(left.nodeId ?? "", right.nodeId ?? "") ||
      compareStrings(left.title, right.title),
  )
}
