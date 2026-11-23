import { GENERIC_ICONS, getCloudIconPath } from "@/features/diagram/cloud/icons"
import {
  createDefaultProperties,
  getSummaryFields,
} from "@/features/diagram/cloud/propertySchemas"
import type {
  CloudCategoryDefinition,
  CloudProviderDefinition,
  CloudServiceCapability,
  CloudServiceDefinition,
} from "@/features/diagram/cloud/types"
import type {
  CloudCategory,
  CloudNodeType,
  CloudProvider,
} from "@/features/diagram/types"

export const CLOUD_PROVIDERS: CloudProviderDefinition[] = [
  {
    id: "AWS",
    label: "Amazon Web Services",
    shortLabel: "AWS",
    description: "Servicios y recursos oficiales de AWS.",
    accent: "amber",
  },
  {
    id: "GOOGLE_CLOUD",
    label: "Google Cloud",
    shortLabel: "GCP",
    description: "Servicios y recursos públicos de Google Cloud.",
    accent: "sky",
  },
  {
    id: "AZURE",
    label: "Microsoft Azure",
    shortLabel: "Azure",
    description: "Arquitectura preparada; catálogo oficial pendiente.",
    accent: "indigo",
  },
  {
    id: "GENERIC_INFRASTRUCTURE",
    label: "Generic Infrastructure",
    shortLabel: "Generic",
    description: "Recursos neutrales para infraestructura multi-proveedor.",
    accent: "slate",
  },
]

export const CLOUD_CATEGORIES: CloudCategoryDefinition[] = [
  { id: "COMPUTE", label: "Compute", description: "Cómputo y contenedores" },
  { id: "NETWORKING", label: "Networking", description: "Redes y conectividad" },
  { id: "LOAD_BALANCING", label: "Load balancing", description: "Distribución de tráfico" },
  { id: "STORAGE", label: "Storage", description: "Almacenamiento" },
  { id: "DATABASES", label: "Databases", description: "Bases de datos" },
  { id: "INTEGRATION", label: "Integration", description: "Mensajería y eventos" },
  { id: "SECURITY", label: "Security", description: "Identidad y seguridad" },
  { id: "MONITORING", label: "Monitoring", description: "Observabilidad" },
  { id: "BOUNDARIES", label: "Boundaries", description: "Límites visuales y jerárquicos" },
  { id: "LOGICAL", label: "Logical", description: "Agrupaciones y conectores" },
]

const CATEGORY_SEGMENTS: Record<CloudCategory, string> = {
  COMPUTE: "compute",
  NETWORKING: "networking",
  LOAD_BALANCING: "load-balancing",
  STORAGE: "storage",
  DATABASES: "databases",
  INTEGRATION: "integration",
  SECURITY: "security",
  MONITORING: "monitoring",
  BOUNDARIES: "boundaries",
  LOGICAL: "logical",
}

interface ServiceInput {
  id: string
  provider: CloudProvider
  category: CloudCategory
  name: string
  description: string
  schemaId: string
  capabilities: CloudServiceCapability[]
  summaryFields?: string[]
  nodeType?: CloudNodeType
  iconPath?: string
  tags?: string[]
}

function defineService(input: ServiceInput): CloudServiceDefinition {
  const iconPath = input.iconPath ?? getCloudIconPath(input.id) ?? GENERIC_ICONS.resource
  return {
    id: input.id,
    provider: input.provider,
    category: input.category,
    name: input.name,
    description: input.description,
    nodeType: input.nodeType ?? "cloudResource",
    iconPath,
    propertySchemaId: input.schemaId,
    summaryFields: getSummaryFields(input.schemaId, input.summaryFields),
    capabilities: input.capabilities,
    tags: input.tags ?? [],
    defaultProperties: createDefaultProperties(input.schemaId),
  }
}

function awsService(
  category: CloudCategory,
  key: string,
  name: string,
  description: string,
  schemaId: string,
  capabilities: CloudServiceCapability[],
  summaryFields?: string[],
): CloudServiceDefinition {
  return defineService({
    id: `aws.${CATEGORY_SEGMENTS[category]}.${key}`,
    provider: "AWS",
    category,
    name,
    description,
    schemaId,
    capabilities,
    summaryFields,
  })
}

function gcpService(
  category: CloudCategory,
  key: string,
  name: string,
  description: string,
  schemaId: string,
  capabilities: CloudServiceCapability[],
  summaryFields?: string[],
  iconPath?: string,
): CloudServiceDefinition {
  return defineService({
    id: `gcp.${CATEGORY_SEGMENTS[category]}.${key}`,
    provider: "GOOGLE_CLOUD",
    category,
    name,
    description,
    schemaId,
    capabilities,
    summaryFields,
    iconPath,
  })
}

function genericService(
  category: CloudCategory,
  key: string,
  name: string,
  description: string,
  schemaId: string,
  capabilities: CloudServiceCapability[],
): CloudServiceDefinition {
  return defineService({
    id: `generic.${CATEGORY_SEGMENTS[category]}.${key}`,
    provider: "GENERIC_INFRASTRUCTURE",
    category,
    name,
    description,
    schemaId,
    capabilities,
  })
}

function boundaryService(
  provider: CloudProvider,
  key: string,
  name: string,
  description: string,
): CloudServiceDefinition {
  const prefix = provider === "AWS" ? "aws" : provider === "GOOGLE_CLOUD" ? "gcp" : "generic"
  return defineService({
    id: `${prefix}.boundaries.${key}`,
    provider,
    category: "BOUNDARIES",
    name,
    description,
    schemaId: "boundary",
    nodeType: "cloudBoundary",
    capabilities: ["boundary"],
    iconPath: GENERIC_ICONS.boundary,
    summaryFields: ["name", "region"],
  })
}

const AWS_SERVICES: CloudServiceDefinition[] = [
  awsService("COMPUTE", "ec2-instance", "EC2 Instance", "Instancia de cómputo elástico.", "computeInstance", ["compute", "instance"], ["name", "machineType", "zone"]),
  awsService("COMPUTE", "ecs", "ECS", "Servicio de contenedores elasticados.", "container", ["container", "compute"], ["name", "cluster", "desiredReplicas"]),
  awsService("COMPUTE", "eks", "EKS", "Cluster administrado de Kubernetes.", "cluster", ["container", "compute"], ["name", "region", "nodeCount"]),
  awsService("COMPUTE", "lambda", "Lambda", "Función serverless orientada a eventos.", "serverless", ["serverless"], ["name", "runtime", "trigger"]),
  awsService("COMPUTE", "batch", "Batch", "Procesamiento por lotes a escala.", "container", ["compute", "container"], ["name", "cluster", "image"]),
  awsService("COMPUTE", "auto-scaling-group", "Auto Scaling Group", "Grupo administrado de instancias con escalado.", "autoScalingGroup", ["managedGroup", "compute"], ["name", "desiredCapacity", "minCapacity"]),

  awsService("NETWORKING", "vpc", "VPC", "Red privada virtual de AWS.", "vpc", ["network", "boundary"], ["name", "cidrBlock", "region"]),
  awsService("NETWORKING", "public-subnet", "Public Subnet", "Subred con ruta a Internet.", "subnet", ["network", "boundary"], ["name", "cidrBlock", "availabilityZone"]),
  awsService("NETWORKING", "private-subnet", "Private Subnet", "Subred sin ruta pública a Internet.", "subnet", ["network", "boundary"], ["name", "cidrBlock", "availabilityZone"]),
  awsService("NETWORKING", "availability-zone", "Availability Zone", "Zona de disponibilidad dentro de una región.", "boundary", ["boundary"], ["name", "region"]),
  awsService("NETWORKING", "internet-gateway", "Internet Gateway", "Puerta de enlace a Internet para una VPC.", "network", ["network"]),
  awsService("NETWORKING", "nat-gateway", "NAT Gateway", "Salida a Internet para subredes privadas.", "network", ["network"]),
  awsService("NETWORKING", "route-table", "Route Table", "Tabla de rutas de una VPC.", "route", ["network"]),
  awsService("NETWORKING", "transit-gateway", "Transit Gateway", "Hub de conectividad entre VPCs y redes.", "network", ["network"]),
  awsService("NETWORKING", "vpc-endpoint", "VPC Endpoint", "Acceso privado a servicios de AWS.", "network", ["network"]),
  awsService("NETWORKING", "vpn-gateway", "VPN Gateway", "Conectividad VPN site-to-site.", "vpn", ["network"]),
  awsService("NETWORKING", "direct-connect", "Direct Connect", "Conexión dedicada a AWS.", "interconnect", ["network"]),

  awsService("LOAD_BALANCING", "application-load-balancer", "Application Load Balancer", "Balanceador de capa 7 para HTTP/HTTPS.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  awsService("LOAD_BALANCING", "network-load-balancer", "Network Load Balancer", "Balanceador de capa 4 de alto rendimiento.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  awsService("LOAD_BALANCING", "gateway-load-balancer", "Gateway Load Balancer", "Balanceador para appliances de red.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  awsService("LOAD_BALANCING", "classic-load-balancer", "Classic Load Balancer", "Balanceador clásico de AWS.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  awsService("LOAD_BALANCING", "target-group", "Target Group", "Destinos registrados para un balanceador.", "targetGroup", ["targetGroup", "network"], ["name", "protocol", "port"]),

  awsService("STORAGE", "s3", "S3", "Almacenamiento de objetos.", "storage", ["storage"], ["name", "storageClass", "region"]),
  awsService("STORAGE", "ebs", "EBS", "Volumen de bloques para EC2.", "storage", ["storage"], ["name", "storageClass"]),
  awsService("STORAGE", "efs", "EFS", "Sistema de archivos compartido.", "storage", ["storage"], ["name", "storageClass"]),
  awsService("STORAGE", "fsx", "FSx", "Sistema de archivos administrado.", "storage", ["storage"], ["name", "storageClass"]),

  awsService("DATABASES", "rds", "RDS", "Base de datos relacional administrada.", "database", ["database"], ["name", "engine", "highAvailability"]),
  awsService("DATABASES", "aurora", "Aurora", "Base de datos relacional de alto rendimiento.", "database", ["database"], ["name", "engine", "highAvailability"]),
  awsService("DATABASES", "dynamodb", "DynamoDB", "Base de datos NoSQL administrada.", "database", ["database"], ["name", "engine"]),
  awsService("DATABASES", "elasticache", "ElastiCache", "Caché administrada en memoria.", "database", ["database"], ["name", "engine"]),
  awsService("DATABASES", "redshift", "Redshift", "Data warehouse administrado.", "database", ["database"], ["name", "engine"]),

  awsService("INTEGRATION", "sqs", "SQS", "Cola administrada de mensajes.", "queue", ["queue", "integration"], ["name", "queueType"]),
  awsService("INTEGRATION", "sns", "SNS", "Notificaciones y temas pub/sub.", "queue", ["queue", "integration"], ["name", "queueType"]),
  awsService("INTEGRATION", "eventbridge", "EventBridge", "Bus de eventos administrado.", "integration", ["integration"], ["name", "endpoint"]),
  awsService("INTEGRATION", "api-gateway", "API Gateway", "API HTTP administrada.", "integration", ["integration", "loadBalancer"], ["name", "protocol", "endpoint"]),
  awsService("INTEGRATION", "step-functions", "Step Functions", "Orquestación de workflows serverless.", "integration", ["integration"], ["name", "endpoint"]),

  awsService("SECURITY", "iam", "IAM", "Identidades y permisos de AWS.", "security", ["security"], ["name", "scope", "effect"]),
  awsService("SECURITY", "security-group", "Security Group", "Control de tráfico a nivel de instancia.", "security", ["security"], ["name", "scope"]),
  awsService("SECURITY", "network-acl", "Network ACL", "Control de tráfico a nivel de subred.", "security", ["security", "network"], ["name", "scope"]),
  awsService("SECURITY", "waf", "WAF", "Protección de aplicaciones web.", "security", ["security"], ["name", "policy"]),
  awsService("SECURITY", "kms", "KMS", "Gestión de claves de cifrado.", "security", ["security"], ["name", "policy"]),
  awsService("SECURITY", "secrets-manager", "Secrets Manager", "Almacenamiento seguro de secretos.", "security", ["security"], ["name", "scope"]),
  awsService("SECURITY", "shield", "Shield", "Protección contra ataques DDoS.", "security", ["security"], ["name", "policy"]),

  awsService("MONITORING", "cloudwatch", "CloudWatch", "Métricas, logs y alarmas.", "monitoring", ["monitoring"], ["name", "metric", "threshold"]),
  awsService("MONITORING", "cloudtrail", "CloudTrail", "Auditoría de actividad de cuenta.", "monitoring", ["monitoring"], ["name", "metric"]),

  boundaryService("AWS", "cloud-account", "Cloud Account", "Cuenta de AWS."),
  boundaryService("AWS", "region", "Region", "Región de AWS."),
  boundaryService("AWS", "availability-zone", "Availability Zone", "Zona de disponibilidad de AWS."),
  boundaryService("AWS", "vpc", "VPC", "Límite de VPC."),
  boundaryService("AWS", "subnet", "Subnet", "Límite de subred."),
  boundaryService("AWS", "cluster", "Cluster", "Agrupamiento lógico de recursos."),
]

const GCP_SERVICES: CloudServiceDefinition[] = [
  gcpService("COMPUTE", "compute-engine", "Compute Engine", "Máquinas virtuales de Google Cloud.", "computeInstance", ["compute", "instance"], ["name", "machineType", "zone"]),
  gcpService("COMPUTE", "vm-instance", "VM Instance", "Instancia individual de Compute Engine.", "computeInstance", ["compute", "instance"], ["name", "machineType", "zone"]),
  gcpService("COMPUTE", "managed-instance-group", "Managed Instance Group", "Grupo administrado de instancias regional o zonal.", "managedInstanceGroup", ["managedGroup", "compute"], ["name", "scope", "targetInstances"]),
  gcpService("COMPUTE", "gke", "GKE", "Cluster administrado de Kubernetes.", "cluster", ["container", "compute"], ["name", "region", "nodeCount"]),
  gcpService("COMPUTE", "cloud-run", "Cloud Run", "Contenedores serverless.", "serverless", ["serverless", "container"], ["name", "runtime", "trigger"]),
  gcpService("COMPUTE", "cloud-functions", "Cloud Functions / Cloud Run functions", "Funciones serverless orientadas a eventos.", "serverless", ["serverless"], ["name", "runtime", "trigger"]),

  gcpService("NETWORKING", "vpc-network", "VPC Network", "Red privada virtual de Google Cloud.", "vpc", ["network", "boundary"], ["name", "cidrBlock"]),
  gcpService("NETWORKING", "subnet", "Subnet", "Subred regional de una VPC.", "subnet", ["network", "boundary"], ["name", "cidrBlock", "region"]),
  gcpService("NETWORKING", "firewall-rules", "Firewall Rules", "Reglas de firewall de VPC.", "security", ["security", "network"], ["name", "policy", "effect"]),
  gcpService("NETWORKING", "cloud-router", "Cloud Router", "Router administrado para conectividad dinámica.", "network", ["network"], ["name", "region"]),
  gcpService("NETWORKING", "cloud-nat", "Cloud NAT", "Traducción de direcciones de red administrada.", "network", ["network"], ["name", "region"]),
  gcpService("NETWORKING", "vpn", "VPN", "Conectividad VPN híbrida.", "vpn", ["network"], ["name", "gateway"]),
  gcpService("NETWORKING", "cloud-interconnect", "Cloud Interconnect", "Conexión dedicada a Google Cloud.", "interconnect", ["network"], ["name", "location", "bandwidth"]),
  gcpService("NETWORKING", "routes", "Routes", "Rutas personalizadas de VPC.", "route", ["network"], ["name", "destination"]),

  gcpService("LOAD_BALANCING", "global-external-alb", "Global External Application Load Balancer", "Balanceador externo global de aplicaciones.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "regional-external-alb", "Regional External Application Load Balancer", "Balanceador externo regional de aplicaciones.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "internal-alb", "Internal Application Load Balancer", "Balanceador interno de aplicaciones.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "network-load-balancer", "Network Load Balancer", "Balanceador de red de capa 4.", "loadBalancer", ["loadBalancer", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "backend-service", "Backend Service", "Servicio backend de un balanceador.", "targetGroup", ["targetGroup", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "health-check", "Health Check", "Comprobación de salud de backend.", "healthCheck", ["healthCheck", "network"], ["name", "protocol", "port"]),
  gcpService("LOAD_BALANCING", "network-endpoint-group", "Network Endpoint Group", "Grupo de endpoints de red.", "targetGroup", ["targetGroup", "network"], ["name", "port"]),

  gcpService("STORAGE", "cloud-storage", "Cloud Storage", "Almacenamiento de objetos.", "storage", ["storage"], ["name", "storageClass"]),
  gcpService("STORAGE", "persistent-disk", "Persistent Disk", "Almacenamiento de bloques.", "storage", ["storage"], ["name", "storageClass"]),
  gcpService("STORAGE", "filestore", "Filestore", "Sistema de archivos NAS administrado.", "storage", ["storage"], ["name", "storageClass"]),

  gcpService("DATABASES", "cloud-sql", "Cloud SQL", "Base de datos relacional administrada.", "database", ["database"], ["name", "engine", "highAvailability"]),
  gcpService("DATABASES", "alloydb", "AlloyDB", "Base de datos PostgreSQL de alto rendimiento.", "database", ["database"], ["name", "engine", "highAvailability"], GENERIC_ICONS.resource),
  gcpService("DATABASES", "cloud-spanner", "Cloud Spanner", "Base de datos relacional distribuida.", "database", ["database"], ["name", "engine", "highAvailability"]),
  gcpService("DATABASES", "firestore", "Firestore", "Base de datos documental NoSQL.", "database", ["database"], ["name", "engine"]),
  gcpService("DATABASES", "bigtable", "Bigtable", "Base de datos NoSQL de gran escala.", "database", ["database"], ["name", "engine"]),
  gcpService("DATABASES", "memorystore", "Memorystore", "Caché administrada en memoria.", "database", ["database"], ["name", "engine"]),

  gcpService("INTEGRATION", "pubsub", "Pub/Sub", "Mensajería asíncrona publish/subscribe.", "queue", ["queue", "integration"], ["name", "queueType"]),
  gcpService("INTEGRATION", "eventarc", "Eventarc", "Entrega de eventos administrada.", "integration", ["integration"], ["name", "endpoint"]),
  gcpService("INTEGRATION", "api-gateway", "API Gateway", "Gateway administrado de APIs.", "integration", ["integration", "loadBalancer"], ["name", "protocol", "endpoint"]),
  gcpService("INTEGRATION", "apigee", "Apigee", "Plataforma de gestión de APIs.", "integration", ["integration"], ["name", "endpoint"]),
  gcpService("INTEGRATION", "workflows", "Workflows", "Orquestación de servicios.", "integration", ["integration"], ["name", "endpoint"]),
  gcpService("INTEGRATION", "dataflow", "Dataflow", "Procesamiento de streaming y batch.", "integration", ["integration"], ["name", "endpoint"]),

  gcpService("SECURITY", "iam", "IAM", "Identidades y permisos de Google Cloud.", "security", ["security"], ["name", "scope", "effect"]),
  gcpService("SECURITY", "cloud-kms", "Cloud KMS", "Gestión de claves de cifrado.", "security", ["security"], ["name", "policy"]),
  gcpService("SECURITY", "secret-manager", "Secret Manager", "Almacenamiento seguro de secretos.", "security", ["security"], ["name", "scope"]),

  gcpService("MONITORING", "cloud-monitoring", "Cloud Monitoring", "Métricas y alertas.", "monitoring", ["monitoring"], ["name", "metric", "threshold"]),
  gcpService("MONITORING", "cloud-logging", "Cloud Logging", "Logs centralizados.", "monitoring", ["monitoring"], ["name", "metric"]),

  boundaryService("GOOGLE_CLOUD", "project", "Project", "Proyecto de Google Cloud."),
  boundaryService("GOOGLE_CLOUD", "region", "Region", "Región de Google Cloud."),
  boundaryService("GOOGLE_CLOUD", "zone", "Zone", "Zona de Google Cloud."),
  boundaryService("GOOGLE_CLOUD", "vpc-network", "VPC Network", "Límite de VPC Network."),
  boundaryService("GOOGLE_CLOUD", "subnet", "Subnet", "Límite de subred."),
  boundaryService("GOOGLE_CLOUD", "cluster", "Cluster", "Agrupamiento lógico de recursos."),
]

const GENERIC_SERVICES: CloudServiceDefinition[] = [
  genericService("COMPUTE", "server", "Server", "Servidor o instancia genérica.", "computeInstance", ["compute", "instance"]),
  genericService("COMPUTE", "container", "Container", "Carga de trabajo containerizada.", "container", ["container"]),
  genericService("NETWORKING", "network", "Network", "Red genérica.", "network", ["network"]),
  genericService("LOAD_BALANCING", "load-balancer", "Load Balancer", "Balanceador genérico.", "loadBalancer", ["loadBalancer", "network"]),
  genericService("STORAGE", "storage", "Storage", "Almacenamiento genérico.", "storage", ["storage"]),
  genericService("DATABASES", "database", "Database", "Base de datos genérica.", "database", ["database"]),
  genericService("INTEGRATION", "queue", "Message Queue", "Cola de mensajes genérica.", "queue", ["queue", "integration"]),
  genericService("SECURITY", "firewall", "Firewall", "Control de red genérico.", "security", ["security", "network"]),
  genericService("MONITORING", "monitoring", "Monitoring", "Monitoreo genérico.", "monitoring", ["monitoring"]),

  boundaryService("GENERIC_INFRASTRUCTURE", "cloud-account", "Cloud Account", "Cuenta cloud genérica."),
  boundaryService("GENERIC_INFRASTRUCTURE", "region", "Region", "Región genérica."),
  boundaryService("GENERIC_INFRASTRUCTURE", "availability-zone", "Availability Zone", "Zona de disponibilidad genérica."),
  boundaryService("GENERIC_INFRASTRUCTURE", "network", "Network", "Límite de red."),
  boundaryService("GENERIC_INFRASTRUCTURE", "subnet", "Subnet", "Límite de subred."),
  boundaryService("GENERIC_INFRASTRUCTURE", "cluster", "Cluster", "Agrupamiento lógico."),
]

const LOGICAL_SERVICES: CloudServiceDefinition[] = [
  defineService({
    id: "generic.logical.group",
    provider: "GENERIC_INFRASTRUCTURE",
    category: "LOGICAL",
    name: "Logical Group",
    description: "Agrupación lógica que puede abarcar varias zonas.",
    schemaId: "connector",
    nodeType: "cloudGroup",
    capabilities: ["connector"],
    iconPath: GENERIC_ICONS.group,
  }),
  defineService({
    id: "generic.logical.management-connector",
    provider: "GENERIC_INFRASTRUCTURE",
    category: "LOGICAL",
    name: "Management Connector",
    description: "Conector para relaciones de administración multi-zona.",
    schemaId: "connector",
    nodeType: "cloudConnector",
    capabilities: ["connector"],
    iconPath: GENERIC_ICONS.connector,
  }),
  defineService({
    id: "generic.logical.instance-template",
    provider: "GENERIC_INFRASTRUCTURE",
    category: "LOGICAL",
    name: "Instance Template",
    description: "Plantilla reutilizable de instancia.",
    schemaId: "instanceTemplate",
    capabilities: ["instance"],
    iconPath: GENERIC_ICONS.resource,
  }),
  defineService({
    id: "generic.logical.health-check",
    provider: "GENERIC_INFRASTRUCTURE",
    category: "LOGICAL",
    name: "Health Check",
    description: "Comprobación de salud reutilizable.",
    schemaId: "healthCheck",
    capabilities: ["healthCheck"],
  }),
]

export const CLOUD_SERVICE_DEFINITIONS: CloudServiceDefinition[] = [
  ...AWS_SERVICES,
  ...GCP_SERVICES,
  ...GENERIC_SERVICES,
  ...LOGICAL_SERVICES,
]

const CLOUD_SERVICE_MAP = new Map(
  CLOUD_SERVICE_DEFINITIONS.map((definition) => [definition.id, definition]),
)

export const CLOUD_ICON_SOURCES = {
  aws: "AWS Architecture Icons (q1-2022), https://aws.amazon.com/architecture/icons/",
  googleCloud:
    "Google Cloud public icons, https://cloud.google.com/icons (copiados localmente desde una réplica pública de SVG)",
  generic: "Iconos neutrales creados para DiagramLab (no oficiales)",
} as const

export function getCloudServiceDefinition(id: string | undefined): CloudServiceDefinition {
  const definition = id ? CLOUD_SERVICE_MAP.get(id) : undefined
  if (!definition) throw new Error(`Unknown cloud service id: ${id ?? "undefined"}`)
  return definition
}

export function tryGetCloudServiceDefinition(
  id: string | undefined,
): CloudServiceDefinition | undefined {
  return id ? CLOUD_SERVICE_MAP.get(id) : undefined
}

export function isCloudServiceId(value: string): boolean {
  return CLOUD_SERVICE_MAP.has(value)
}

export function getCloudServices(provider?: CloudProvider): CloudServiceDefinition[] {
  return provider
    ? CLOUD_SERVICE_DEFINITIONS.filter((definition) => definition.provider === provider)
    : CLOUD_SERVICE_DEFINITIONS
}

export function getCloudServicesByCategory(
  provider: CloudProvider,
  category: CloudCategory,
): CloudServiceDefinition[] {
  return getCloudServices(provider).filter((definition) => definition.category === category)
}

export function getCloudCategoriesForProvider(provider: CloudProvider): CloudCategoryDefinition[] {
  if (provider === "AZURE") return CLOUD_CATEGORIES
  const used = new Set(getCloudServices(provider).map((definition) => definition.category))
  return CLOUD_CATEGORIES.filter((category) => used.has(category.id))
}

export function getCloudBoundaries(provider: CloudProvider): CloudServiceDefinition[] {
  return getCloudServices(provider).filter((definition) => definition.nodeType === "cloudBoundary")
}

export function getCloudConnectors(): CloudServiceDefinition[] {
  return CLOUD_SERVICE_DEFINITIONS.filter(
    (definition) =>
      definition.nodeType === "cloudConnector" || definition.nodeType === "cloudGroup",
  )
}

export function getCloudProviderDefinition(provider: CloudProvider): CloudProviderDefinition {
  return CLOUD_PROVIDERS.find((item) => item.id === provider) ?? CLOUD_PROVIDERS[3]
}

export function getCloudCategoryLabel(category: CloudCategory): string {
  return CLOUD_CATEGORIES.find((item) => item.id === category)?.label ?? category
}
