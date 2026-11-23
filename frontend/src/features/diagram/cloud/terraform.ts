import type { CloudPropertyValue } from "@/features/diagram/cloud/types"
import type { DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"

type TerraformProviderName = "aws" | "google"

type ResourceRole =
  | "vpc"
  | "subnet"
  | "instance"
  | "securityGroup"
  | "loadBalancer"
  | "targetGroup"
  | "managedGroup"
  | "database"
  | "storage"
  | "volume"
  | "healthCheck"
  | "instanceTemplate"
  | "queue"
  | "function"
  | "container"
  | "firewall"
  | "other"

interface ResourceSpec {
  type: string
  role: ResourceRole
}

interface TerraformOptions {
  projectName?: string
  region?: string
}

interface GeneratorContext {
  byId: Map<string, DiagramNode>
  edges: DiagramEdge[]
  specs: Map<string, ResourceSpec>
  addresses: Map<string, string>
  roles: Map<string, ResourceRole>
  providers: Map<string, TerraformProviderName>
  nameIndex: Map<string, string>
}

const AWS_SERVICES: Record<string, ResourceSpec> = {
  "aws.compute.ec2-instance": { type: "aws_instance", role: "instance" },
  "aws.compute.auto-scaling-group": { type: "aws_autoscaling_group", role: "managedGroup" },
  "aws.compute.ecs": { type: "aws_ecs_cluster", role: "container" },
  "aws.compute.eks": { type: "aws_eks_cluster", role: "container" },
  "aws.compute.lambda": { type: "aws_lambda_function", role: "function" },
  "aws.networking.vpc": { type: "aws_vpc", role: "vpc" },
  "aws.networking.public-subnet": { type: "aws_subnet", role: "subnet" },
  "aws.networking.private-subnet": { type: "aws_subnet", role: "subnet" },
  "aws.networking.internet-gateway": { type: "aws_internet_gateway", role: "other" },
  "aws.networking.nat-gateway": { type: "aws_nat_gateway", role: "other" },
  "aws.networking.route-table": { type: "aws_route_table", role: "other" },
  "aws.networking.transit-gateway": { type: "aws_ec2_transit_gateway", role: "other" },
  "aws.networking.vpn-gateway": { type: "aws_vpn_gateway", role: "other" },
  "aws.load-balancing.application-load-balancer": { type: "aws_lb", role: "loadBalancer" },
  "aws.load-balancing.network-load-balancer": { type: "aws_lb", role: "loadBalancer" },
  "aws.load-balancing.gateway-load-balancer": { type: "aws_lb", role: "loadBalancer" },
  "aws.load-balancing.classic-load-balancer": { type: "aws_lb", role: "loadBalancer" },
  "aws.load-balancing.target-group": { type: "aws_lb_target_group", role: "targetGroup" },
  "aws.storage.s3": { type: "aws_s3_bucket", role: "storage" },
  "aws.storage.ebs": { type: "aws_ebs_volume", role: "volume" },
  "aws.storage.efs": { type: "aws_efs_file_system", role: "storage" },
  "aws.databases.rds": { type: "aws_db_instance", role: "database" },
  "aws.databases.aurora": { type: "aws_db_instance", role: "database" },
  "aws.databases.dynamodb": { type: "aws_dynamodb_table", role: "database" },
  "aws.databases.elasticache": { type: "aws_elasticache_cluster", role: "database" },
  "aws.databases.redshift": { type: "aws_redshift_cluster", role: "database" },
  "aws.integration.sqs": { type: "aws_sqs_queue", role: "queue" },
  "aws.integration.sns": { type: "aws_sns_topic", role: "queue" },
  "aws.integration.eventbridge": { type: "aws_cloudwatch_event_bus", role: "queue" },
  "aws.integration.api-gateway": { type: "aws_api_gateway_rest_api", role: "loadBalancer" },
  "aws.security.security-group": { type: "aws_security_group", role: "securityGroup" },
  "aws.security.network-acl": { type: "aws_network_acl", role: "firewall" },
  "aws.security.waf": { type: "aws_wafv2_web_acl", role: "firewall" },
  "aws.security.kms": { type: "aws_kms_key", role: "other" },
  "aws.monitoring.cloudwatch": { type: "aws_cloudwatch_metric_alarm", role: "other" },
}

const GOOGLE_SERVICES: Record<string, ResourceSpec> = {
  "gcp.compute.compute-engine": { type: "google_compute_instance", role: "instance" },
  "gcp.compute.vm-instance": { type: "google_compute_instance", role: "instance" },
  "gcp.compute.managed-instance-group": {
    type: "google_compute_instance_group_manager",
    role: "managedGroup",
  },
  "gcp.compute.gke": { type: "google_container_cluster", role: "container" },
  "gcp.compute.cloud-run": { type: "google_cloud_run_service", role: "container" },
  "gcp.compute.cloud-functions": { type: "google_cloudfunctions_function", role: "function" },
  "gcp.networking.vpc-network": { type: "google_compute_network", role: "vpc" },
  "gcp.networking.subnet": { type: "google_compute_subnetwork", role: "subnet" },
  "gcp.networking.firewall-rules": { type: "google_compute_firewall", role: "firewall" },
  "gcp.networking.cloud-router": { type: "google_compute_router", role: "other" },
  "gcp.networking.cloud-nat": { type: "google_compute_router_nat", role: "other" },
  "gcp.networking.vpn": { type: "google_compute_vpn_gateway", role: "other" },
  "gcp.networking.routes": { type: "google_compute_route", role: "other" },
  "gcp.load-balancing.global-external-alb": {
    type: "google_compute_backend_service",
    role: "loadBalancer",
  },
  "gcp.load-balancing.regional-external-alb": {
    type: "google_compute_backend_service",
    role: "loadBalancer",
  },
  "gcp.load-balancing.internal-alb": {
    type: "google_compute_backend_service",
    role: "loadBalancer",
  },
  "gcp.load-balancing.network-load-balancer": {
    type: "google_compute_backend_service",
    role: "loadBalancer",
  },
  "gcp.load-balancing.backend-service": {
    type: "google_compute_backend_service",
    role: "targetGroup",
  },
  "gcp.load-balancing.health-check": { type: "google_compute_health_check", role: "healthCheck" },
  "gcp.load-balancing.network-endpoint-group": {
    type: "google_compute_network_endpoint_group",
    role: "targetGroup",
  },
  "gcp.storage.cloud-storage": { type: "google_storage_bucket", role: "storage" },
  "gcp.storage.persistent-disk": { type: "google_compute_disk", role: "volume" },
  "gcp.storage.filestore": { type: "google_filestore_instance", role: "storage" },
  "gcp.databases.cloud-sql": { type: "google_sql_database_instance", role: "database" },
  "gcp.databases.alloydb": { type: "google_sql_database_instance", role: "database" },
  "gcp.databases.cloud-spanner": { type: "google_spanner_instance", role: "database" },
  "gcp.databases.firestore": { type: "google_firestore_database", role: "database" },
  "gcp.databases.bigtable": { type: "google_bigtable_instance", role: "database" },
  "gcp.databases.memorystore": { type: "google_redis_instance", role: "database" },
  "gcp.integration.pubsub": { type: "google_pubsub_topic", role: "queue" },
  "gcp.integration.eventarc": { type: "google_eventarc_trigger", role: "queue" },
  "gcp.integration.api-gateway": { type: "google_api_gateway_gateway", role: "loadBalancer" },
  "gcp.security.cloud-kms": { type: "google_kms_key_ring", role: "other" },
  "gcp.security.secret-manager": { type: "google_secret_manager_secret", role: "other" },
  "gcp.monitoring.cloud-monitoring": { type: "google_monitoring_alert_policy", role: "other" },
}

const GENERIC_SERVICES: Partial<Record<TerraformProviderName, Record<string, ResourceSpec>>> = {
  aws: {
    "generic.logical.instance-template": { type: "aws_launch_template", role: "instanceTemplate" },
    "generic.logical.health-check": { type: "aws_route53_health_check", role: "healthCheck" },
  },
  google: {
    "generic.logical.instance-template": {
      type: "google_compute_instance_template",
      role: "instanceTemplate",
    },
    "generic.logical.health-check": { type: "google_compute_health_check", role: "healthCheck" },
  },
}

const REFERENCE_KEYS = new Set([
  "healthCheck",
  "instanceTemplate",
  "launchTemplate",
  "network",
  "networkId",
  "securityGroup",
  "securityGroupId",
  "securityGroupIds",
  "subnet",
  "subnetId",
  "subnetwork",
  "targetGroup",
  "targetGroups",
  "vpc",
  "vpcId",
])

const SKIP_PROPERTY_KEYS = new Set([
  "description",
  "endpoint",
  "name",
  "privateIp",
  "publicIp",
  "region",
  "status",
  "summary",
  "visibility",
])

const NUMERIC_ATTRIBUTES = new Set([
  "allocated_storage",
  "disk_size",
  "from_port",
  "instance_count",
  "max_size",
  "min_size",
  "port",
  "priority",
  "retention",
  "storage_gb",
  "target_size",
  "to_port",
])

const BOOLEAN_ATTRIBUTES = new Set([
  "associate_public_ip_address",
  "auto_create_subnetworks",
  "autoscaling",
  "enabled",
  "encrypted",
  "fifo_queue",
  "high_availability",
  "internal",
  "map_public_ip_on_launch",
  "multi_az",
])

const RESERVED_NAMES = new Set([
  "count",
  "false",
  "for",
  "for_each",
  "if",
  "in",
  "module",
  "null",
  "output",
  "provider",
  "resource",
  "terraform",
  "true",
  "var",
])

const OUTPUT_ROLES = new Set<ResourceRole>([
  "database",
  "instance",
  "loadBalancer",
  "managedGroup",
  "securityGroup",
  "storage",
  "subnet",
  "targetGroup",
  "vpc",
])

/** Convierte etiquetas humanas en identificadores HCL seguros y repetibles. */
export function sanitizeResourceName(value: string): string {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  const safe = normalized || "resource"
  const prefixed = /^[0-9]/.test(safe) || RESERVED_NAMES.has(safe) ? `r_${safe}` : safe
  return prefixed
}

/** Escapa cadenas para HCL, incluidas comillas, barras, saltos e interpolaciones. */
export function escapeHclString(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\$\{/g, () => "$${")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t")
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

function quote(value: string): string {
  return `"${escapeHclString(value)}"`
}

function nonEmptyString(value: CloudPropertyValue | undefined): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed || null
}

function numericValue(value: CloudPropertyValue | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string" || !value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function booleanValue(value: CloudPropertyValue | undefined): boolean | null {
  if (typeof value === "boolean") return value
  if (typeof value !== "string") return null
  const normalized = value.trim().toLowerCase()
  if (["true", "yes", "1", "si"].includes(normalized)) return true
  if (["false", "no", "0"].includes(normalized)) return false
  return null
}

function stringList(value: CloudPropertyValue | undefined): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter((item) => item.length > 0)
  }
  const text = nonEmptyString(value)
  if (!text) return []
  return text.split(",").map((item) => item.trim()).filter((item) => item.length > 0)
}

function renderList(values: string[]): string {
  return `[${values.map(quote).join(", ")}]`
}

/** Listas de referencias HCL: los recursos van sin comillas para que Terraform resuelva el grafo. */
function renderReferences(values: string[]): string {
  return `[${values.join(", ")}]`
}

function formatValue(value: CloudPropertyValue, attribute: string): string | null {
  if (Array.isArray(value)) return renderList(stringList(value))
  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null
  if (NUMERIC_ATTRIBUTES.has(attribute)) {
    const numeric = numericValue(value)
    return numeric === null ? null : String(numeric)
  }
  if (BOOLEAN_ATTRIBUTES.has(attribute)) {
    const boolean = booleanValue(value)
    return boolean === null ? null : boolean ? "true" : "false"
  }
  const text = nonEmptyString(value)
  return text === null ? null : quote(text)
}

function nodeLabel(node: DiagramNode): string {
  const properties = node.data.properties ?? {}
  return (
    nonEmptyString(properties.name) ??
    nonEmptyString(node.data.customName) ??
    node.data.label?.trim() ??
    node.id
  )
}

function resolveProvider(node: DiagramNode, nodes: DiagramNode[]): TerraformProviderName {
  const explicit = node.data.provider
  if (explicit === "AWS") return "aws"
  if (explicit === "GOOGLE_CLOUD") return "google"
  if (node.data.serviceId?.startsWith("aws.")) return "aws"
  if (node.data.serviceId?.startsWith("gcp.")) return "google"

  const counts = { aws: 0, google: 0 }
  for (const candidate of nodes) {
    if (candidate.data.provider === "AWS") counts.aws += 1
    else if (candidate.data.provider === "GOOGLE_CLOUD") counts.google += 1
  }
  if (counts.aws !== counts.google) return counts.aws > counts.google ? "aws" : "google"
  return "aws"
}

function getResourceSpec(
  node: DiagramNode,
  provider: TerraformProviderName,
): ResourceSpec | null {
  const serviceId = node.data.serviceId
  if (!serviceId) return null
  const catalog = provider === "aws" ? AWS_SERVICES : GOOGLE_SERVICES
  const specific = catalog[serviceId]
  if (specific) return specific
  return GENERIC_SERVICES[provider]?.[serviceId] ?? null
}

function normalizedNameKey(value: string): string {
  return sanitizeResourceName(value)
}

function collectAncestorIds(node: DiagramNode, byId: Map<string, DiagramNode>): string[] {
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

function findAncestorAddress(
  context: GeneratorContext,
  node: DiagramNode,
  role: ResourceRole,
): string | null {
  for (const ancestorId of collectAncestorIds(node, context.byId)) {
    if (context.roles.get(ancestorId) !== role) continue
    const address = context.addresses.get(ancestorId)
    if (address) return address
  }
  return null
}

function findConnectedAddress(
  context: GeneratorContext,
  nodeId: string,
  role: ResourceRole,
): string | null {
  const edges = [...context.edges].sort((left, right) => compareStrings(left.id, right.id))
  for (const edge of edges) {
    const otherId = edge.source === nodeId ? edge.target : edge.target === nodeId ? edge.source : null
    if (!otherId || context.roles.get(otherId) !== role) continue
    const address = context.addresses.get(otherId)
    if (address) return address
  }
  return null
}

function resolveAddress(
  context: GeneratorContext,
  value: CloudPropertyValue | undefined,
  currentAddress: string,
): string | null {
  const text = nonEmptyString(value)
  if (!text) return null
  const candidates = [text, normalizedNameKey(text)]
  for (const key of candidates) {
    const address = context.addresses.get(key) ?? context.nameIndex.get(key)
    if (address && address !== currentAddress) return address
  }
  return null
}

function resolveAddressList(
  context: GeneratorContext,
  value: CloudPropertyValue | undefined,
  currentAddress: string,
): string[] {
  const values = stringList(value)
  const resolved = values
    .map((item) => resolveAddress(context, item, currentAddress))
    .filter((address): address is string => address !== null)
  return [...new Set(resolved)].sort(compareStrings)
}

function referenceFor(provider: TerraformProviderName, role: ResourceRole, address: string): string {
  if (provider === "google") return `${address}.self_link`
  if (role === "targetGroup" || role === "instanceTemplate") return `${address}.arn`
  return `${address}.id`
}

function aliasFor(provider: TerraformProviderName, role: ResourceRole, key: string): string {
  const common: Record<string, string> = {
    healthCheck: "health_check",
    instanceTemplate: "instance_template",
    launchTemplate: "launch_template",
    network: "network",
    networkId: "network",
    securityGroup: "security_group",
    securityGroupId: "security_group",
    securityGroupIds: "security_groups",
    subnet: "subnet_id",
    subnetId: "subnet_id",
    subnetwork: "subnetwork",
    targetGroup: "target_group",
    targetGroups: "target_groups",
    vpc: "vpc_id",
    vpcId: "vpc_id",
  }
  if (common[key]) return common[key]

  const byProvider: Record<TerraformProviderName, Record<string, string>> = {
    aws: {
      availabilityZone: "availability_zone",
      cidrBlock: "cidr_block",
      image: "ami",
      imageId: "ami",
      machineType: "instance_type",
      storageGb: "allocated_storage",
    },
    google: {
      availabilityZone: "zone",
      cidrBlock: role === "vpc" ? "auto_create_subnetworks" : "ip_cidr_range",
      engine: "database_version",
      image: "image",
      imageId: "image",
      instanceClass: "tier",
      storageGb: "disk_size",
      version: "database_version",
      zone: "zone",
    },
  }
  return byProvider[provider][key] ?? sanitizeResourceName(key)
}

function nameAttribute(spec: ResourceSpec): string {
  if (spec.type === "aws_s3_bucket") return "bucket"
  if (spec.type === "aws_lambda_function") return "function_name"
  return "name"
}

function scalingCount(context: GeneratorContext, node: DiagramNode, spec: ResourceSpec): number | null {
  if (spec.role !== "instance") return null
  if (findAncestorAddress(context, node, "managedGroup")) return null
  const properties = node.data.properties ?? {}
  const candidates = [node.data.instanceCount, properties.instanceCount, properties.instances]
  for (const candidate of candidates) {
    const numeric = numericValue(candidate)
    if (numeric !== null && Number.isInteger(numeric) && numeric > 1) return numeric
  }
  return null
}

class BlockWriter {
  private readonly lines: string[] = []
  private readonly attributes = new Set<string>()

  add(attribute: string, value: string | null): void {
    if (!value || this.attributes.has(attribute)) return
    this.attributes.add(attribute)
    this.lines.push(`  ${attribute} = ${value}`)
  }

  raw(...lines: string[]): void {
    this.lines.push(...lines)
  }

  block(header: string, body: string[]): void {
    this.lines.push(`  ${header} {`, ...body.map((line) => `    ${line}`), "  }")
  }

  has(attribute: string): boolean {
    return this.attributes.has(attribute)
  }

  toString(): string {
    return this.lines.join("\n")
  }
}

function addPortRules(
  writer: BlockWriter,
  properties: Record<string, CloudPropertyValue>,
  spec: ResourceSpec,
): void {
  const ports = [...new Set(stringList(properties.ports ?? properties.port))]
  if (ports.length === 0) return
  const numbers = ports
    .map((port) => numericValue(port))
    .filter((port): port is number => port !== null && Number.isInteger(port))
  if (spec.role === "securityGroup" && numbers.length > 0) {
    writer.block("ingress", [
      `from_port = ${Math.min(...numbers)}`,
      `to_port = ${Math.max(...numbers)}`,
      'protocol = "tcp"',
      'cidr_blocks = ["0.0.0.0/0"]',
    ])
    writer.block("egress", [
      "from_port = 0",
      "to_port = 0",
      'protocol = "-1"',
      'cidr_blocks = ["0.0.0.0/0"]',
    ])
  } else {
    writer.add(
      "ports",
      renderList(numbers.length > 0 ? numbers.map(String) : ports),
    )
  }
}

function addRoleAttributes(
  writer: BlockWriter,
  context: GeneratorContext,
  node: DiagramNode,
  spec: ResourceSpec,
  provider: TerraformProviderName,
  address: string,
  handled: Set<string>,
): void {
  const properties = node.data.properties ?? {}
  const vpcAddress = findAncestorAddress(context, node, "vpc")
  const subnetAddress = findAncestorAddress(context, node, "subnet")
  const securityGroupAddress = findAncestorAddress(context, node, "securityGroup")

  switch (spec.role) {
    case "vpc": {
      writer.add(provider === "aws" ? "enable_dns_hostnames" : "auto_create_subnetworks", "true")
      break
    }
    case "subnet": {
      if (vpcAddress) {
        writer.add(provider === "aws" ? "vpc_id" : "network", referenceFor(provider, "vpc", vpcAddress))
        handled.add("vpcId")
        handled.add("vpc")
        handled.add("networkId")
      }
      if (provider === "aws" && properties.visibility === "public") {
        writer.add("map_public_ip_on_launch", "true")
      }
      break
    }
    case "instance": {
      if (provider === "aws") {
        if (subnetAddress) {
          writer.add("subnet_id", referenceFor(provider, "subnet", subnetAddress))
          handled.add("subnetId")
          handled.add("subnet")
        }
        if (securityGroupAddress) {
          writer.add("vpc_security_group_ids", renderList([securityGroupAddress]))
          handled.add("securityGroupId")
          handled.add("securityGroup")
        }
        if (booleanValue(properties.publicIp) || nonEmptyString(properties.publicIp)) {
          writer.add("associate_public_ip_address", "true")
        }
      } else {
        const network = vpcAddress ? referenceFor(provider, "vpc", vpcAddress) : '"default"'
        const interfaceBody = [`network = ${network}`]
        if (subnetAddress) {
          interfaceBody.push(`subnetwork = ${referenceFor(provider, "subnet", subnetAddress)}`)
          handled.add("subnetId")
          handled.add("subnet")
          handled.add("subnetwork")
        }
        writer.block("network_interface", interfaceBody)
        handled.add("vpcId")
        handled.add("vpc")
        handled.add("networkId")
      }
      break
    }
    case "database": {
      if (provider === "aws" && securityGroupAddress) {
        writer.add("vpc_security_group_ids", renderList([securityGroupAddress]))
        handled.add("securityGroupId")
        handled.add("securityGroup")
      }
      if (provider === "google") {
        const settings: string[] = []
        const tier = nonEmptyString(properties.instanceClass)
        if (tier) settings.push(`tier = ${quote(tier)}`)
        if (booleanValue(properties.highAvailability)) {
          settings.push('availability_type = "REGIONAL"')
        }
        if (settings.length > 0) writer.block("settings", settings)
        handled.add("instanceClass")
        handled.add("highAvailability")
      }
      break
    }
    case "loadBalancer": {
      if (provider === "aws" && subnetAddress) {
        writer.add("subnets", renderList([referenceFor(provider, "subnet", subnetAddress)]))
        handled.add("subnetId")
        handled.add("subnet")
      }
      if (provider === "aws" && securityGroupAddress) {
        writer.add("security_groups", renderList([securityGroupAddress]))
        handled.add("securityGroupId")
        handled.add("securityGroup")
      }
      if (provider === "aws") {
        writer.add('load_balancer_type', quote(properties.type ? String(properties.type) : "application"))
        writer.add("internal", properties.scheme === "internal" ? "true" : "false")
        handled.add("type")
        handled.add("scheme")
      }
      break
    }
    case "targetGroup": {
      if (provider === "aws" && vpcAddress) {
        writer.add("vpc_id", referenceFor(provider, "vpc", vpcAddress))
        handled.add("vpcId")
        handled.add("vpc")
      }
      const healthCheckAddress =
        resolveAddress(context, properties.healthCheck, address) ??
        findConnectedAddress(context, node.id, "healthCheck")
      if (provider === "google" && healthCheckAddress) {
        writer.add("health_checks", renderList([healthCheckAddress]))
        handled.add("healthCheck")
      } else if (provider === "aws" && healthCheckAddress) {
        const path = nonEmptyString(properties.path) ?? "/health"
        writer.block("health_check", [`path = ${quote(path)}`, 'protocol = "HTTP"'])
        handled.add("healthCheck")
        handled.add("path")
      }
      break
    }
    case "managedGroup": {
      if (provider === "aws") {
        if (subnetAddress) {
          writer.add("vpc_zone_identifier", renderReferences([referenceFor(provider, "subnet", subnetAddress)]))
          handled.add("subnetId")
          handled.add("subnet")
        }
        const targetGroups = resolveAddressList(context, properties.targetGroups, address)
        if (targetGroups.length > 0) {
          writer.add(
            "target_group_arns",
            renderReferences(targetGroups.map((target) => referenceFor(provider, "targetGroup", target))),
          )
        }
        handled.add("targetGroups")
        const template =
          resolveAddress(context, properties.launchTemplate, address) ??
          resolveAddress(context, properties.instanceTemplate, address) ??
          nonEmptyString(properties.launchTemplate) ??
          nonEmptyString(properties.instanceTemplate) ??
          `${nodeLabel(node)}-template`
        writer.block("launch_template", [`name = ${quote(template)}`, 'version = "$Latest"'])
        handled.add("launchTemplate")
        handled.add("instanceTemplate")
      } else {
        const targetSize = numericValue(properties.targetInstances)
        if (targetSize !== null) writer.add("target_size", String(targetSize))
        handled.add("targetInstances")
        const template =
          resolveAddress(context, properties.instanceTemplate, address) ??
          findConnectedAddress(context, node.id, "instanceTemplate") ??
          nonEmptyString(properties.instanceTemplate) ??
          `${normalizedNameKey(nodeLabel(node))}-template`
        const versionName = normalizedNameKey(nodeLabel(node))
        writer.block("version", [
          `name = ${quote(versionName)}`,
          `instance_template = ${quote(template)}`,
        ])
        handled.add("instanceTemplate")
        handled.add("launchTemplate")
      }
      break
    }
    case "healthCheck": {
      if (provider === "aws") {
        writer.add("type", quote(properties.protocol ? String(properties.protocol) : "HTTP"))
        writer.add("port", numericValue(properties.port) !== null ? String(numericValue(properties.port)) : "80")
        const path = nonEmptyString(properties.path) ?? "/health"
        writer.add("resource_path", quote(path))
        handled.add("protocol")
        handled.add("port")
        handled.add("path")
      }
      break
    }
    case "instanceTemplate": {
      if (provider === "aws") {
        writer.block("block_device_mappings", [`device_name = "/dev/xvda"`])
      }
      break
    }
    default:
      break
  }
}

function buildResourceBlock(
  context: GeneratorContext,
  node: DiagramNode,
  spec: ResourceSpec,
  provider: TerraformProviderName,
  resourceName: string,
): string {
  const address = `${spec.type}.${resourceName}`
  const properties = node.data.properties ?? {}
  const writer = new BlockWriter()
  const handled = new Set<string>()
  const count = scalingCount(context, node, spec)

  if (count !== null) writer.add("count", String(count))

  const rawName = nodeLabel(node)
  const name = provider === "google" ? sanitizeResourceName(rawName) : rawName
  const nameValue = count !== null ? `"${escapeHclString(name)}-\${count.index}"` : quote(name)
  writer.add(nameAttribute(spec), nameValue)
  handled.add("name")

  addRoleAttributes(writer, context, node, spec, provider, address, handled)

  for (const key of Object.keys(properties).sort(compareStrings)) {
    if (handled.has(key) || SKIP_PROPERTY_KEYS.has(key)) continue
    const value = properties[key]
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue

    const attribute = aliasFor(provider, spec.role, key)
    if (REFERENCE_KEYS.has(key)) {
      const resolved =
        Array.isArray(value) || key.endsWith("Ids") || key.endsWith("Groups")
          ? resolveAddressList(context, value, address)
          : (() => {
              const single = resolveAddress(context, value, address)
              return single ? [single] : []
            })()
      if (resolved.length > 0) {
        const rendered = resolved.map((item) => referenceFor(provider, "other", item))
        writer.add(attribute, attribute.endsWith("s") ? renderReferences(rendered) : rendered[0])
        continue
      }
      const literal = formatValue(value, attribute)
      if (literal) writer.add(attribute, literal)
      continue
    }

    if (
      !handled.has("ports") &&
      (key === "ports" || (key === "port" && spec.role === "securityGroup"))
    ) {
      addPortRules(writer, properties, spec)
      handled.add("ports")
      handled.add("port")
      continue
    }

    const literal = formatValue(value, attribute)
    if (literal) writer.add(attribute, literal)
  }

  if (properties.ports !== undefined && !handled.has("ports") && !writer.has("ports")) {
    addPortRules(writer, properties, spec)
  }

  const dependencies = dependencyAddresses(context, node, address)
  if (dependencies.length > 0) writer.add("depends_on", renderReferences(dependencies))

  return `resource "${spec.type}" "${resourceName}" {\n${writer.toString()}\n}`
}

function dependencyAddresses(
  context: GeneratorContext,
  node: DiagramNode,
  currentAddress: string,
): string[] {
  const dependencies = new Set<string>()
  for (const groupId of [...(node.data.groupIds ?? [])].sort(compareStrings)) {
    const address = context.addresses.get(groupId)
    if (address && address !== currentAddress) dependencies.add(address)
  }
  for (const edge of [...context.edges].sort((left, right) => compareStrings(left.id, right.id))) {
    if (edge.data?.relation !== "logicalGroup") continue
    const otherId = edge.source === node.id ? edge.target : edge.target === node.id ? edge.source : null
    if (!otherId || context.roles.get(otherId) !== "instanceTemplate") continue
    const address = context.addresses.get(otherId)
    if (address && address !== currentAddress) dependencies.add(address)
  }
  return [...dependencies].sort(compareStrings)
}

function buildContext(snapshot: DiagramSnapshot): GeneratorContext {
  const nodes = [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))
  const context: GeneratorContext = {
    byId: new Map(nodes.map((node) => [node.id, node])),
    edges: [...snapshot.edges],
    specs: new Map(),
    addresses: new Map(),
    roles: new Map(),
    providers: new Map(),
    nameIndex: new Map(),
  }

  for (const node of nodes) {
    const provider = resolveProvider(node, nodes)
    const spec = getResourceSpec(node, provider)
    context.providers.set(node.id, provider)
    if (!spec) continue
    context.specs.set(node.id, spec)
    context.roles.set(node.id, spec.role)
  }

  const usedNames = new Set<string>()
  for (const node of nodes) {
    const spec = context.specs.get(node.id)
    if (!spec) continue
    const base = sanitizeResourceName(nodeLabel(node))
    let candidate = base
    let suffix = 2
    while (usedNames.has(candidate)) candidate = `${base}_${suffix++}`
    usedNames.add(candidate)
    const address = `${spec.type}.${candidate}`
    context.addresses.set(node.id, address)

    const keys = [
      node.id,
      node.data.customName ?? "",
      node.data.label ?? "",
      nonEmptyString(node.data.properties?.name) ?? "",
    ]
    for (const key of keys) {
      if (!key || context.nameIndex.has(key)) continue
      context.nameIndex.set(key, address)
      const normalized = normalizedNameKey(key)
      if (!context.nameIndex.has(normalized)) context.nameIndex.set(normalized, address)
    }
  }

  return context
}

function terraformHeader(options: TerraformOptions): string {
  const lines = [
    "# Terraform generado desde el modelo cloud validado de DiagramLab.",
    "# Los recursos están ordenados por identificador de nodo para mantener la salida estable.",
  ]
  if (options.projectName?.trim()) lines.push(`# Proyecto: ${options.projectName.trim()}`)
  if (options.region?.trim()) lines.push(`# Región sugerida: ${options.region.trim()}`)
  return lines.join("\n")
}

function terraformBlock(): string {
  return [
    "terraform {",
    "  required_providers {",
    "    aws = {",
    '      source  = "hashicorp/aws"',
    '      version = "~> 5.0"',
    "    }",
    "    google = {",
    '      source  = "hashicorp/google"',
    '      version = "~> 5.0"',
    "    }",
    "  }",
    "}",
  ].join("\n")
}

function variableBlock(region: string): string {
  return [
    'variable "region" {',
    '  description = "Región de despliegue de la infraestructura."',
    "  type        = string",
    `  default     = ${quote(region)}`,
    "}",
  ].join("\n")
}

function providerBlocks(projectName?: string): string {
  const aws = ['provider "aws" {', "  region = var.region", "}"].join("\n")
  const googleLines = ['provider "google" {', "  region = var.region"]
  if (projectName?.trim()) googleLines.push(`  project = ${quote(projectName.trim())}`)
  googleLines.push("}")
  return `${aws}\n\n${googleLines.join("\n")}`
}

function outputBlocks(context: GeneratorContext): string[] {
  const outputs: string[] = []
  const nodes = [...context.specs.keys()].sort(compareStrings)
  for (const nodeId of nodes) {
    const spec = context.specs.get(nodeId)!
    if (!OUTPUT_ROLES.has(spec.role)) continue
    const node = context.byId.get(nodeId)!
    const address = context.addresses.get(nodeId)!
    const name = `${address.split(".")[1]}_id`
    outputs.push(
      [
        `output "${name}" {`,
        `  description = ${quote(`Identificador de ${nodeLabel(node)}.`)}`,
        `  value       = ${address}.id`,
        "}",
      ].join("\n"),
    )
  }
  return outputs
}

/**
 * Genera HCL determinista a partir de un snapshot cloud. Los servicios no mapeados
 * se documentan como comentario para no producir bloques inválidos.
 */
export function generateCloudTerraform(
  snapshot: DiagramSnapshot,
  options: TerraformOptions = {},
): string {
  const context = buildContext(snapshot)
  const nodes = [...snapshot.nodes].sort((left, right) => compareStrings(left.id, right.id))
  const region = options.region?.trim() || "us-east-1"

  const resourceBlocks: string[] = []
  for (const node of nodes) {
    const spec = context.specs.get(node.id)
    if (!spec) {
      const serviceId = node.data.serviceId?.trim()
      if (!serviceId) {
        resourceBlocks.push(`# Recurso cloud sin service ID: ${node.id}`)
      } else {
        resourceBlocks.push(`# Recurso cloud no mapeado: ${serviceId}`)
      }
      continue
    }
    const provider = context.providers.get(node.id)!
    const resourceName = context.addresses.get(node.id)!.split(".")[1]
    resourceBlocks.push(buildResourceBlock(context, node, spec, provider, resourceName))
  }

  const sections = [
    terraformHeader(options),
    terraformBlock(),
    variableBlock(region),
    providerBlocks(options.projectName),
    ["# Recursos cloud", ...resourceBlocks].join("\n\n"),
  ]
  const outputs = outputBlocks(context)
  if (outputs.length > 0) sections.push(["# Salidas", ...outputs].join("\n\n"))
  return `${sections.join("\n\n")}\n`
}
