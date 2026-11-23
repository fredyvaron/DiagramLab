import type {
  CloudPropertyField,
  CloudPropertySchema,
  CloudPropertyValue,
} from "@/features/diagram/cloud/types"

const f = (field: CloudPropertyField): CloudPropertyField => field

export const PROPERTY_SCHEMAS: Record<string, CloudPropertySchema> = {
  boundary: {
    id: "boundary",
    label: "Límite cloud",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", placeholder: "Nombre del límite" }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
    ],
  },
  computeInstance: {
    id: "computeInstance",
    label: "Compute instance",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "machineType", label: "Machine Type", type: "text", default: "" }),
      f({ key: "operatingSystem", label: "Operating System", type: "text", default: "" }),
      f({ key: "privateIp", label: "Private IP", type: "text", default: "" }),
      f({ key: "publicIp", label: "Public IP", type: "text", default: "" }),
      f({ key: "zone", label: "Zone", type: "text", default: "" }),
      f({ key: "subnet", label: "Subnet", type: "text", default: "" }),
      f({ key: "status", label: "Status", type: "select", default: "running", options: ["running", "stopped", "warning"] }),
      f({ key: "cpu", label: "CPU", type: "number", default: 2, min: 1 }),
      f({ key: "memory", label: "Memory (GB)", type: "number", default: 4, min: 1 }),
    ],
  },
  managedInstanceGroup: {
    id: "managedInstanceGroup",
    label: "Managed instance group",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "scope", label: "Scope", type: "select", default: "regional", options: ["regional", "zonal"] }),
      f({ key: "targetInstances", label: "Target Instances", type: "number", default: 3, min: 1 }),
      f({ key: "minimumInstances", label: "Minimum Instances", type: "number", default: 1, min: 0 }),
      f({ key: "maximumInstances", label: "Maximum Instances", type: "number", default: 6, min: 1 }),
      f({ key: "autoscaling", label: "Autoscaling", type: "boolean", default: true }),
      f({ key: "healthCheck", label: "Health Check", type: "text", default: "" }),
      f({ key: "instanceTemplate", label: "Instance Template", type: "text", default: "" }),
      f({ key: "zones", label: "Zones", type: "tags", default: [] }),
    ],
  },
  instanceTemplate: {
    id: "instanceTemplate",
    label: "Instance template",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "machineType", label: "Machine Type", type: "text", default: "" }),
      f({ key: "operatingSystem", label: "Operating System", type: "text", default: "" }),
      f({ key: "image", label: "Image", type: "text", default: "" }),
      f({ key: "diskSize", label: "Disk Size (GB)", type: "number", default: 20, min: 1 }),
    ],
  },
  autoScalingGroup: {
    id: "autoScalingGroup",
    label: "Auto scaling group",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "minCapacity", label: "Minimum Capacity", type: "number", default: 1, min: 0 }),
      f({ key: "maxCapacity", label: "Maximum Capacity", type: "number", default: 6, min: 1 }),
      f({ key: "desiredCapacity", label: "Desired Capacity", type: "number", default: 3, min: 0 }),
      f({ key: "launchTemplate", label: "Launch Template", type: "text", default: "" }),
      f({ key: "availabilityZones", label: "Availability Zones", type: "tags", default: [] }),
      f({ key: "targetGroups", label: "Target Groups", type: "tags", default: [] }),
    ],
  },
  loadBalancer: {
    id: "loadBalancer",
    label: "Load balancer",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "type", label: "Type", type: "text", default: "" }),
      f({ key: "scheme", label: "Scheme", type: "select", default: "internet-facing", options: ["internet-facing", "internal"] }),
      f({ key: "protocol", label: "Protocol", type: "select", default: "HTTPS", options: ["HTTP", "HTTPS", "TCP", "UDP", "gRPC"] }),
      f({ key: "port", label: "Port", type: "number", default: 443, min: 1, max: 65535 }),
      f({ key: "frontend", label: "Frontend", type: "text", default: "" }),
      f({ key: "backend", label: "Backend", type: "text", default: "" }),
      f({ key: "healthCheck", label: "Health Check", type: "text", default: "" }),
    ],
  },
  targetGroup: {
    id: "targetGroup",
    label: "Target group",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "targetType", label: "Target Type", type: "select", default: "instance", options: ["instance", "ip", "lambda"] }),
      f({ key: "protocol", label: "Protocol", type: "select", default: "HTTP", options: ["HTTP", "HTTPS", "TCP", "gRPC"] }),
      f({ key: "port", label: "Port", type: "number", default: 80, min: 1, max: 65535 }),
      f({ key: "vpc", label: "VPC", type: "text", default: "" }),
      f({ key: "healthCheck", label: "Health Check", type: "text", default: "" }),
    ],
  },
  healthCheck: {
    id: "healthCheck",
    label: "Health check",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "protocol", label: "Protocol", type: "select", default: "HTTP", options: ["HTTP", "HTTPS", "TCP", "gRPC"] }),
      f({ key: "port", label: "Port", type: "number", default: 80, min: 1, max: 65535 }),
      f({ key: "path", label: "Path", type: "text", default: "/health" }),
      f({ key: "intervalSeconds", label: "Interval (s)", type: "number", default: 30, min: 1 }),
    ],
  },
  vpc: {
    id: "vpc",
    label: "VPC",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "cidrBlock", label: "CIDR Block", type: "text", default: "10.0.0.0/16" }),
      f({ key: "ipVersion", label: "IPv4 / IPv6", type: "select", default: "IPv4", options: ["IPv4", "IPv4 + IPv6", "IPv6"] }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
    ],
  },
  subnet: {
    id: "subnet",
    label: "Subnet",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "cidrBlock", label: "CIDR Block", type: "text", default: "10.0.1.0/24" }),
      f({ key: "visibility", label: "Public / Private", type: "select", default: "private", options: ["public", "private"] }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "availabilityZone", label: "Availability Zone", type: "text", default: "" }),
      f({ key: "routeTable", label: "Route Table", type: "text", default: "" }),
    ],
  },
  network: {
    id: "network",
    label: "Network",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "cidrBlock", label: "CIDR Block", type: "text", default: "" }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
    ],
  },
  route: {
    id: "route",
    label: "Route",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "" }),
      f({ key: "destination", label: "Destination", type: "text", default: "0.0.0.0/0" }),
      f({ key: "nextHop", label: "Next Hop", type: "text", default: "" }),
      f({ key: "network", label: "Network", type: "text", default: "" }),
    ],
  },
  vpn: {
    id: "vpn",
    label: "VPN",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "" }),
      f({ key: "gateway", label: "Gateway", type: "text", default: "" }),
      f({ key: "remoteGateway", label: "Remote Gateway", type: "text", default: "" }),
      f({ key: "status", label: "Status", type: "select", default: "disconnected", options: ["connected", "disconnected", "warning"] }),
    ],
  },
  interconnect: {
    id: "interconnect",
    label: "Interconnect",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "" }),
      f({ key: "location", label: "Location", type: "text", default: "" }),
      f({ key: "bandwidth", label: "Bandwidth", type: "text", default: "" }),
      f({ key: "vlan", label: "VLAN", type: "text", default: "" }),
    ],
  },
  storage: {
    id: "storage",
    label: "Storage",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "storageClass", label: "Storage Class", type: "text", default: "" }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "encrypted", label: "Encrypted", type: "boolean", default: true }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
    ],
  },
  database: {
    id: "database",
    label: "Database",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "engine", label: "Engine", type: "text", default: "" }),
      f({ key: "version", label: "Version", type: "text", default: "" }),
      f({ key: "instanceClass", label: "Instance Class", type: "text", default: "" }),
      f({ key: "storageGb", label: "Storage (GB)", type: "number", default: 20, min: 1 }),
      f({ key: "highAvailability", label: "High Availability", type: "boolean", default: false }),
      f({ key: "endpoint", label: "Endpoint", type: "text", default: "" }),
    ],
  },
  queue: {
    id: "queue",
    label: "Queue",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "queueType", label: "Type", type: "select", default: "standard", options: ["standard", "fifo"] }),
      f({ key: "retention", label: "Retention", type: "text", default: "" }),
      f({ key: "visibilityTimeout", label: "Visibility Timeout (s)", type: "number", default: 30, min: 0 }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
    ],
  },
  integration: {
    id: "integration",
    label: "Integration",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "protocol", label: "Protocol", type: "text", default: "" }),
      f({ key: "endpoint", label: "Endpoint", type: "text", default: "" }),
      f({ key: "retryPolicy", label: "Retry Policy", type: "text", default: "" }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
    ],
  },
  container: {
    id: "container",
    label: "Container workload",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "cluster", label: "Cluster", type: "text", default: "" }),
      f({ key: "service", label: "Service", type: "text", default: "" }),
      f({ key: "desiredReplicas", label: "Desired Replicas", type: "number", default: 2, min: 0 }),
      f({ key: "image", label: "Image", type: "text", default: "" }),
      f({ key: "cpu", label: "CPU", type: "text", default: "" }),
      f({ key: "memory", label: "Memory", type: "text", default: "" }),
    ],
  },
  serverless: {
    id: "serverless",
    label: "Serverless function",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "runtime", label: "Runtime", type: "text", default: "" }),
      f({ key: "memory", label: "Memory (MB)", type: "number", default: 256, min: 64 }),
      f({ key: "timeout", label: "Timeout (s)", type: "number", default: 30, min: 1 }),
      f({ key: "trigger", label: "Trigger", type: "text", default: "" }),
    ],
  },
  security: {
    id: "security",
    label: "Security control",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "policy", label: "Policy", type: "text", default: "" }),
      f({ key: "scope", label: "Scope", type: "text", default: "" }),
      f({ key: "effect", label: "Effect", type: "select", default: "allow", options: ["allow", "deny"] }),
      f({ key: "enabled", label: "Enabled", type: "boolean", default: true }),
    ],
  },
  monitoring: {
    id: "monitoring",
    label: "Monitoring",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "metric", label: "Metric", type: "text", default: "" }),
      f({ key: "threshold", label: "Threshold", type: "text", default: "" }),
      f({ key: "period", label: "Period", type: "text", default: "" }),
      f({ key: "notification", label: "Notification", type: "text", default: "" }),
    ],
  },
  cluster: {
    id: "cluster",
    label: "Cluster",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "provider", label: "Provider", type: "text", default: "" }),
      f({ key: "region", label: "Region", type: "text", default: "" }),
      f({ key: "nodeCount", label: "Node Count", type: "number", default: 3, min: 1 }),
      f({ key: "version", label: "Version", type: "text", default: "" }),
    ],
  },
  genericResource: {
    id: "genericResource",
    label: "Generic resource",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "type", label: "Type", type: "text", default: "" }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
      f({ key: "status", label: "Status", type: "select", default: "unknown", options: ["running", "stopped", "warning", "unknown"] }),
    ],
  },
  connector: {
    id: "connector",
    label: "Logical connector",
    fields: [
      f({ key: "name", label: "Name", type: "text", default: "", required: true }),
      f({ key: "relation", label: "Relation", type: "text", default: "manages" }),
      f({ key: "direction", label: "Direction", type: "select", default: "unidirectional", options: ["unidirectional", "bidirectional"] }),
      f({ key: "description", label: "Description", type: "textarea", default: "" }),
    ],
  },
}

export function getPropertySchema(id: string): CloudPropertySchema {
  return PROPERTY_SCHEMAS[id] ?? PROPERTY_SCHEMAS.genericResource
}

function defaultValue(field: CloudPropertyField): CloudPropertyValue {
  if (field.default !== undefined) return field.default
  if (field.type === "boolean") return false
  if (field.type === "number") return 0
  if (field.type === "tags") return []
  return ""
}

export function createDefaultProperties(schemaId: string): Record<string, CloudPropertyValue> {
  return Object.fromEntries(
    getPropertySchema(schemaId).fields.map((field) => [field.key, defaultValue(field)]),
  )
}

export function getSummaryFields(schemaId: string, preferred: string[] = []): string[] {
  const keys = getPropertySchema(schemaId).fields.map((field) => field.key)
  const unique = [...new Set([...preferred, ...keys])]
  return unique.filter((key) => keys.includes(key)).slice(0, 3)
}
