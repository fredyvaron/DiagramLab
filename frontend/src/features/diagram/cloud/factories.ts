import { getCloudServiceDefinition } from "@/features/diagram/cloud/catalog"
import { getPropertySchema } from "@/features/diagram/cloud/propertySchemas"
import { CLOUD_RELATION_MAP } from "@/features/diagram/cloud/relations"
import type { CloudPropertyValue } from "@/features/diagram/cloud/types"
import type {
  CloudNodeSize,
  CloudProvider,
  CloudServiceStatus,
  ConnectionDraft,
  DiagramEdge,
  DiagramNode,
  DiagramNodeData,
  DiagramSnapshot,
  RelationKind,
  XYPosition,
} from "@/features/diagram/types"

export function createCloudId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

const DEFAULT_SIZES: Record<string, CloudNodeSize> = {
  cloudResource: { width: 230, height: 104 },
  cloudBoundary: { width: 460, height: 280 },
  cloudGroup: { width: 380, height: 240 },
  cloudConnector: { width: 160, height: 84 },
}

export interface CreateCloudNodeOptions {
  id?: string
  label?: string
  customName?: string
  properties?: Record<string, CloudPropertyValue>
  parentId?: string | null
  groupIds?: string[]
  collapsed?: boolean
  hidden?: boolean
  instanceCount?: number
  size?: CloudNodeSize
}

export function buildCloudSummary(
  definition: ReturnType<typeof getCloudServiceDefinition>,
  properties: Record<string, CloudPropertyValue>,
): string {
  return definition.summaryFields
    .map((key) => {
      const value = properties[key]
      if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
        return null
      }
      const display = Array.isArray(value) ? value.join(", ") : String(value)
      return `${key}: ${display}`
    })
    .filter((part): part is string => part !== null)
    .join(" · ")
}

export function getCloudStatusFromProperties(
  properties: Record<string, CloudPropertyValue>,
): CloudServiceStatus {
  const value = properties.status
  return value === "running" || value === "stopped" || value === "warning"
    ? value
    : "unknown"
}

export function createCloudNode(
  serviceId: string,
  position: XYPosition,
  options: CreateCloudNodeOptions = {},
): DiagramNode {
  const definition = getCloudServiceDefinition(serviceId)
  const properties = { ...definition.defaultProperties, ...options.properties }
  const hasNameField = getPropertySchema(definition.propertySchemaId).fields.some(
    (field) => field.key === "name",
  )
  const providedName = options.label ?? options.customName ?? String(properties.name ?? "")
  const resolvedName = providedName.trim() ? providedName : definition.name
  const finalProperties = hasNameField ? { ...properties, name: resolvedName } : properties
  const customName = options.customName ?? resolvedName
  const label = options.label ?? customName
  const size = options.size ?? DEFAULT_SIZES[definition.nodeType] ?? DEFAULT_SIZES.cloudResource

  const data: DiagramNodeData = {
    label,
    description: definition.description,
    provider: definition.provider,
    serviceId: definition.id,
    nodeType: definition.nodeType,
    customName,
    status: getCloudStatusFromProperties(finalProperties),
    summary: buildCloudSummary(definition, finalProperties),
    properties: finalProperties,
    size,
    parentId: options.parentId ?? null,
    groupIds: options.groupIds ?? [],
    collapsed: options.collapsed ?? false,
    instanceCount: options.instanceCount,
    iconPath: definition.iconPath,
  }

  return {
    id: options.id ?? createCloudId(`cloud-${definition.nodeType}`),
    type: definition.nodeType,
    position,
    data,
    style: { width: size.width, height: size.height },
    ...(options.parentId ? { parentId: options.parentId } : {}),
    ...(options.hidden ? { hidden: true } : {}),
  }
}

export interface CreateCloudEdgeOptions {
  id?: string
  label?: string
  protocol?: string
  port?: string | number
  direction?: "unidirectional" | "bidirectional"
  lineStyle?: "solid" | "dashed" | "dotted"
  color?: string
  animated?: boolean
}

export function createCloudEdge(
  connection: ConnectionDraft,
  relation: RelationKind,
  options: CreateCloudEdgeOptions = {},
): DiagramEdge {
  const definition = CLOUD_RELATION_MAP.get(relation)
  return {
    id: options.id ?? createCloudId("cloud-edge"),
    type: "relation",
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? undefined,
    targetHandle: connection.targetHandle ?? undefined,
    data: {
      relation,
      label: options.label ?? "",
      animated: options.animated ?? false,
      relationCategory: definition?.relationCategory ?? "communication",
      protocol: options.protocol ?? definition?.protocol ?? "",
      port: options.port ?? "",
      direction: options.direction ?? "unidirectional",
      lineStyle: options.lineStyle ?? "solid",
      color: options.color ?? definition?.stroke,
    },
  }
}

function cloudEdge(
  id: string,
  source: string,
  target: string,
  relation: RelationKind,
  label = "",
): DiagramEdge {
  return createCloudEdge({ source, target }, relation, { id, label })
}

export function createAwsHaTemplate(): DiagramSnapshot {
  const nodes: DiagramNode[] = [
    createCloudNode("aws.boundaries.region", { x: 0, y: 0 }, {
      id: "ha-aws-region",
      label: "us-east-1",
      customName: "us-east-1",
      properties: { name: "us-east-1", region: "us-east-1", description: "HA region" },
      size: { width: 1180, height: 860 },
    }),
    createCloudNode("aws.boundaries.vpc", { x: 40, y: 80 }, {
      id: "ha-aws-vpc",
      label: "app-vpc",
      customName: "app-vpc",
      parentId: "ha-aws-region",
      properties: { name: "app-vpc", region: "us-east-1", description: "HA VPC" },
      size: { width: 1080, height: 740 },
    }),
    createCloudNode("aws.load-balancing.application-load-balancer", { x: 80, y: 140 }, {
      id: "ha-aws-alb",
      parentId: "ha-aws-vpc",
      label: "public-alb",
      customName: "public-alb",
      properties: { name: "public-alb", scheme: "internet-facing", protocol: "HTTPS", port: 443 },
    }),
    createCloudNode("aws.load-balancing.target-group", { x: 380, y: 140 }, {
      id: "ha-aws-target-group",
      parentId: "ha-aws-vpc",
      label: "web-targets",
      customName: "web-targets",
      properties: { name: "web-targets", targetType: "instance", protocol: "HTTP", port: 80 },
    }),
    createCloudNode("aws.compute.auto-scaling-group", { x: 700, y: 140 }, {
      id: "ha-aws-asg",
      parentId: "ha-aws-vpc",
      label: "web-asg",
      customName: "web-asg",
      properties: {
        name: "web-asg",
        minCapacity: 1,
        maxCapacity: 6,
        desiredCapacity: 3,
        launchTemplate: "web-template",
        availabilityZones: ["us-east-1a", "us-east-1b", "us-east-1c"],
        targetGroups: ["web-targets"],
      },
      instanceCount: 3,
    }),
    createCloudNode("aws.boundaries.availability-zone", { x: 80, y: 360 }, {
      id: "ha-aws-az-a",
      parentId: "ha-aws-vpc",
      label: "us-east-1a",
      customName: "us-east-1a",
      properties: { name: "us-east-1a", region: "us-east-1" },
      size: { width: 300, height: 280 },
    }),
    createCloudNode("aws.boundaries.availability-zone", { x: 400, y: 360 }, {
      id: "ha-aws-az-b",
      parentId: "ha-aws-vpc",
      label: "us-east-1b",
      customName: "us-east-1b",
      properties: { name: "us-east-1b", region: "us-east-1" },
      size: { width: 300, height: 280 },
    }),
    createCloudNode("aws.boundaries.availability-zone", { x: 720, y: 360 }, {
      id: "ha-aws-az-c",
      parentId: "ha-aws-vpc",
      label: "us-east-1c",
      customName: "us-east-1c",
      properties: { name: "us-east-1c", region: "us-east-1" },
      size: { width: 300, height: 280 },
    }),
    createCloudNode("aws.compute.ec2-instance", { x: 105, y: 430 }, {
      id: "ha-aws-ec2-a",
      parentId: "ha-aws-az-a",
      groupIds: ["ha-aws-asg"],
      label: "web-01",
      customName: "web-01",
      properties: { name: "web-01", machineType: "t3.medium", zone: "us-east-1a", status: "running" },
    }),
    createCloudNode("aws.compute.ec2-instance", { x: 425, y: 430 }, {
      id: "ha-aws-ec2-b",
      parentId: "ha-aws-az-b",
      groupIds: ["ha-aws-asg"],
      label: "web-02",
      customName: "web-02",
      properties: { name: "web-02", machineType: "t3.medium", zone: "us-east-1b", status: "running" },
    }),
    createCloudNode("aws.compute.ec2-instance", { x: 745, y: 430 }, {
      id: "ha-aws-ec2-c",
      parentId: "ha-aws-az-c",
      groupIds: ["ha-aws-asg"],
      label: "web-03",
      customName: "web-03",
      properties: { name: "web-03", machineType: "t3.medium", zone: "us-east-1c", status: "running" },
    }),
    createCloudNode("generic.logical.health-check", { x: 420, y: 280 }, {
      id: "ha-aws-health-check",
      parentId: "ha-aws-vpc",
      label: "web-health",
      customName: "web-health",
      properties: { name: "web-health", protocol: "HTTP", port: 80, path: "/health" },
    }),
  ]

  return {
    viewport: null,
    nodes,
    edges: [
      cloudEdge("ha-aws-edge-1", "ha-aws-alb", "ha-aws-target-group", "https", "HTTPS"),
      cloudEdge("ha-aws-edge-2", "ha-aws-health-check", "ha-aws-target-group", "tcp", "health"),
      cloudEdge("ha-aws-edge-3", "ha-aws-asg", "ha-aws-ec2-a", "management", "administra"),
      cloudEdge("ha-aws-edge-4", "ha-aws-asg", "ha-aws-ec2-b", "management", "administra"),
      cloudEdge("ha-aws-edge-5", "ha-aws-asg", "ha-aws-ec2-c", "management", "administra"),
      cloudEdge("ha-aws-edge-6", "ha-aws-asg", "ha-aws-target-group", "management", "registra"),
    ],
  }
}

export function createGcpHaTemplate(): DiagramSnapshot {
  const nodes: DiagramNode[] = [
    createCloudNode("gcp.boundaries.project", { x: 0, y: 0 }, {
      id: "ha-gcp-project",
      label: "diagramlab-prod",
      customName: "diagramlab-prod",
      properties: { name: "diagramlab-prod", description: "Production project" },
      size: { width: 1200, height: 900 },
    }),
    createCloudNode("gcp.boundaries.region", { x: 40, y: 80 }, {
      id: "ha-gcp-region",
      parentId: "ha-gcp-project",
      label: "us-central1",
      customName: "us-central1",
      properties: { name: "us-central1", region: "us-central1" },
      size: { width: 1100, height: 780 },
    }),
    createCloudNode("gcp.boundaries.vpc-network", { x: 40, y: 140 }, {
      id: "ha-gcp-vpc",
      parentId: "ha-gcp-region",
      label: "app-network",
      customName: "app-network",
      properties: { name: "app-network", cidrBlock: "10.0.0.0/16" },
      size: { width: 1000, height: 680 },
    }),
    createCloudNode("gcp.load-balancing.global-external-alb", { x: 80, y: 190 }, {
      id: "ha-gcp-lb",
      parentId: "ha-gcp-vpc",
      label: "web-lb",
      customName: "web-lb",
      properties: { name: "web-lb", protocol: "HTTPS", port: 443, scheme: "internet-facing" },
    }),
    createCloudNode("gcp.load-balancing.backend-service", { x: 380, y: 190 }, {
      id: "ha-gcp-backend",
      parentId: "ha-gcp-vpc",
      label: "web-backend",
      customName: "web-backend",
      properties: { name: "web-backend", protocol: "HTTP", port: 80 },
    }),
    createCloudNode("gcp.load-balancing.health-check", { x: 700, y: 190 }, {
      id: "ha-gcp-health-check",
      parentId: "ha-gcp-vpc",
      label: "web-health",
      customName: "web-health",
      properties: { name: "web-health", protocol: "HTTP", port: 80, path: "/health" },
    }),
    createCloudNode("gcp.compute.managed-instance-group", { x: 80, y: 330 }, {
      id: "ha-gcp-mig",
      parentId: "ha-gcp-vpc",
      label: "web-mig",
      customName: "web-mig",
      properties: {
        name: "web-mig",
        scope: "regional",
        targetInstances: 3,
        minimumInstances: 1,
        maximumInstances: 6,
        autoscaling: true,
        healthCheck: "web-health",
        instanceTemplate: "web-template",
        zones: ["us-central1-a", "us-central1-b", "us-central1-c"],
      },
      instanceCount: 3,
    }),
    createCloudNode("generic.logical.instance-template", { x: 380, y: 330 }, {
      id: "ha-gcp-template",
      parentId: "ha-gcp-vpc",
      label: "web-template",
      customName: "web-template",
      properties: { name: "web-template", machineType: "e2-medium", operatingSystem: "Ubuntu 22.04" },
    }),
    createCloudNode("gcp.boundaries.zone", { x: 80, y: 480 }, {
      id: "ha-gcp-zone-a",
      parentId: "ha-gcp-vpc",
      label: "us-central1-a",
      customName: "us-central1-a",
      properties: { name: "us-central1-a", region: "us-central1" },
      size: { width: 280, height: 250 },
    }),
    createCloudNode("gcp.boundaries.zone", { x: 400, y: 480 }, {
      id: "ha-gcp-zone-b",
      parentId: "ha-gcp-vpc",
      label: "us-central1-b",
      customName: "us-central1-b",
      properties: { name: "us-central1-b", region: "us-central1" },
      size: { width: 280, height: 250 },
    }),
    createCloudNode("gcp.boundaries.zone", { x: 720, y: 480 }, {
      id: "ha-gcp-zone-c",
      parentId: "ha-gcp-vpc",
      label: "us-central1-c",
      customName: "us-central1-c",
      properties: { name: "us-central1-c", region: "us-central1" },
      size: { width: 280, height: 250 },
    }),
    createCloudNode("gcp.compute.vm-instance", { x: 105, y: 550 }, {
      id: "ha-gcp-vm-a",
      parentId: "ha-gcp-zone-a",
      groupIds: ["ha-gcp-mig"],
      label: "web-01",
      customName: "web-01",
      properties: { name: "web-01", machineType: "e2-medium", zone: "us-central1-a", status: "running" },
    }),
    createCloudNode("gcp.compute.vm-instance", { x: 425, y: 550 }, {
      id: "ha-gcp-vm-b",
      parentId: "ha-gcp-zone-b",
      groupIds: ["ha-gcp-mig"],
      label: "web-02",
      customName: "web-02",
      properties: { name: "web-02", machineType: "e2-medium", zone: "us-central1-b", status: "running" },
    }),
    createCloudNode("gcp.compute.vm-instance", { x: 745, y: 550 }, {
      id: "ha-gcp-vm-c",
      parentId: "ha-gcp-zone-c",
      groupIds: ["ha-gcp-mig"],
      label: "web-03",
      customName: "web-03",
      properties: { name: "web-03", machineType: "e2-medium", zone: "us-central1-c", status: "running" },
    }),
  ]

  return {
    viewport: null,
    nodes,
    edges: [
      cloudEdge("ha-gcp-edge-1", "ha-gcp-lb", "ha-gcp-backend", "https", "HTTPS"),
      cloudEdge("ha-gcp-edge-2", "ha-gcp-health-check", "ha-gcp-backend", "tcp", "health"),
      cloudEdge("ha-gcp-edge-3", "ha-gcp-mig", "ha-gcp-vm-a", "management", "administra"),
      cloudEdge("ha-gcp-edge-4", "ha-gcp-mig", "ha-gcp-vm-b", "management", "administra"),
      cloudEdge("ha-gcp-edge-5", "ha-gcp-mig", "ha-gcp-vm-c", "management", "administra"),
      cloudEdge("ha-gcp-edge-6", "ha-gcp-template", "ha-gcp-mig", "logicalGroup", "template"),
    ],
  }
}

export function createCloudHaTemplate(provider: CloudProvider): DiagramSnapshot {
  if (provider === "GOOGLE_CLOUD") return createGcpHaTemplate()
  if (provider === "AWS") return createAwsHaTemplate()
  return {
    viewport: null,
    nodes: [
      createCloudNode("generic.boundaries.region", { x: 0, y: 0 }, {
        id: "ha-generic-region",
        label: "Region",
        customName: "Region",
        properties: { name: "Region" },
        size: { width: 620, height: 420 },
      }),
      createCloudNode("generic.compute.server", { x: 60, y: 100 }, {
        id: "ha-generic-server-a",
        parentId: "ha-generic-region",
        label: "server-01",
        customName: "server-01",
      }),
      createCloudNode("generic.compute.server", { x: 330, y: 100 }, {
        id: "ha-generic-server-b",
        parentId: "ha-generic-region",
        label: "server-02",
        customName: "server-02",
      }),
    ],
    edges: [cloudEdge("ha-generic-edge-1", "ha-generic-server-a", "ha-generic-server-b", "tcp", "TCP")],
  }
}
