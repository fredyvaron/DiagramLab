import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import {
  CLOUD_CATEGORIES,
  CLOUD_PROVIDERS,
  CLOUD_SERVICE_DEFINITIONS,
  getCloudCategoriesForProvider,
  getCloudServiceDefinition,
  getCloudServices,
  isCloudServiceId,
  tryGetCloudServiceDefinition,
} from "@/features/diagram/cloud/catalog"
import { CLOUD_SERVICE_MIME, parseCloudDragPayload, setCloudDragPayload } from "@/features/diagram/cloud/dnd"
import {
  createAwsHaTemplate,
  createCloudEdge,
  createCloudHaTemplate,
  createCloudNode,
  createGcpHaTemplate,
} from "@/features/diagram/cloud/factories"
import { getCloudDescendantIds, setGroupCollapsed } from "@/features/diagram/cloud/groups"
import { getCloudIconPath } from "@/features/diagram/cloud/icons"
import { filterCloudServices, matchesCloudService } from "@/features/diagram/cloud/selectors"
import {
  validateCloudConnection,
  validateCloudProperties,
} from "@/features/diagram/cloud/validation"
import { CLOUD_RELATION_DEFINITIONS } from "@/features/diagram/cloud/relations"
import { CURRENT_SCHEMA_VERSION, parseDiagram, serializeDiagram, stringifyDiagram } from "@/features/diagram/serialization"
import { validateDiagram } from "@/features/diagram/validation"
import type { DiagramNode } from "@/features/diagram/types"

const AWS_EC2 = "aws.compute.ec2-instance"
const AWS_ASG = "aws.compute.auto-scaling-group"
const GCP_MIG = "gcp.compute.managed-instance-group"

class FakeDataTransfer {
  private values = new Map<string, string>()

  setData(type: string, value: string) {
    this.values.set(type, value)
  }

  getData(type: string) {
    return this.values.get(type) ?? ""
  }
}

describe("cloud catalog", () => {
  it("uses stable ids, providers and categories", () => {
    const ids = CLOUD_SERVICE_DEFINITIONS.map((definition) => definition.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(isCloudServiceId(AWS_EC2)).toBe(true)
    expect(isCloudServiceId("aws.compute.unknown")).toBe(false)
    expect(tryGetCloudServiceDefinition("aws.compute.unknown")).toBeUndefined()
    expect(getCloudServiceDefinition(AWS_EC2).provider).toBe("AWS")
    expect(getCloudServiceDefinition(AWS_ASG).capabilities).toContain("managedGroup")
    expect(getCloudServiceDefinition(GCP_MIG).category).toBe("COMPUTE")
    expect(getCloudServices("GOOGLE_CLOUD").length).toBeGreaterThan(30)
    expect(CLOUD_PROVIDERS.map((provider) => provider.id)).toContain("AZURE")
    expect(CLOUD_CATEGORIES.length).toBe(10)
  })

  it("keeps Azure prepared but without an official catalog", () => {
    expect(getCloudServices("AZURE")).toEqual([])
    expect(getCloudCategoriesForProvider("AZURE")).toHaveLength(CLOUD_CATEGORIES.length)
  })

  it("resolves local official icon files", () => {
    const serviceIds = [AWS_EC2, GCP_MIG, "aws.load-balancing.application-load-balancer"]
    for (const serviceId of serviceIds) {
      const path = getCloudIconPath(serviceId)
      expect(path).toBeTruthy()
      expect(existsSync(join(process.cwd(), "public", path!.replace(/^\//, "")))).toBe(true)
    }
    expect(getCloudIconPath("unknown.service")).toBeUndefined()
  })

  it("searches by name, description, accent-insensitive text and favorites", () => {
    const definitions = getCloudServices()
    expect(matchesCloudService(getCloudServiceDefinition(AWS_EC2), "instancia")).toBe(true)
    expect(matchesCloudService(getCloudServiceDefinition(AWS_EC2), "computo")).toBe(true)
    expect(matchesCloudService(getCloudServiceDefinition(AWS_EC2), "zzzz")).toBe(false)
    expect(filterCloudServices(definitions, { query: "pub/sub", favorites: [] }).length).toBeGreaterThan(0)
    expect(
      filterCloudServices(definitions, {
        query: "",
        category: "LOAD_BALANCING",
        favorites: [AWS_EC2],
      }).every((definition) => definition.category === "LOAD_BALANCING"),
    ).toBe(true)
    expect(
      filterCloudServices(definitions, { favoritesOnly: true, favorites: [AWS_EC2] }).map(
        (definition) => definition.id,
      ),
    ).toEqual([AWS_EC2])
  })

  it("reads and writes cloud drag payloads", () => {
    const transfer = new FakeDataTransfer()
    setCloudDragPayload(transfer, AWS_EC2)
    expect(transfer.getData(CLOUD_SERVICE_MIME)).toBe(AWS_EC2)
    expect(transfer.getData("text/plain")).toBe(AWS_EC2)
    expect(parseCloudDragPayload(AWS_EC2)).toBe(AWS_EC2)
    expect(parseCloudDragPayload("aws.compute.fake")).toBeNull()
    expect(parseCloudDragPayload(null)).toBeNull()
  })
})

describe("cloud factories and high availability", () => {
  it("creates cloud nodes with stable service metadata and default names", () => {
    const node = createCloudNode(AWS_EC2, { x: 10, y: 20 })
    expect(node.id).toMatch(/^cloud-cloudResource-/)
    expect(node.type).toBe("cloudResource")
    expect(node.position).toEqual({ x: 10, y: 20 })
    expect(node.data.provider).toBe("AWS")
    expect(node.data.serviceId).toBe(AWS_EC2)
    expect(node.data.nodeType).toBe("cloudResource")
    expect(node.data.label).toBe("EC2 Instance")
    expect(node.data.properties?.name).toBe("EC2 Instance")
    expect(node.data.size).toEqual({ width: 230, height: 104 })
    expect(node.style).toEqual({ width: 230, height: 104 })
  })

  it("creates edges with protocol, port, direction and style", () => {
    const edge = createCloudEdge(
      { source: "a", target: "b" },
      "https",
      { port: 443, direction: "bidirectional", lineStyle: "dashed", label: "secure" },
    )
    expect(edge.id).toMatch(/^cloud-edge-/)
    expect(edge.data?.relationCategory).toBe("communication")
    expect(edge.data?.protocol).toBe("HTTPS")
    expect(edge.data?.port).toBe(443)
    expect(edge.data?.direction).toBe("bidirectional")
    expect(edge.data?.lineStyle).toBe("dashed")
    expect(edge.data?.label).toBe("secure")
  })

  it("builds valid AWS and GCP multi-zone HA templates", () => {
    const aws = createAwsHaTemplate()
    const gcp = createGcpHaTemplate()

    expect(validateDiagram(aws, "CLOUD_INFRASTRUCTURE")).toEqual([])
    expect(validateDiagram(gcp, "CLOUD_INFRASTRUCTURE")).toEqual([])
    expect(validateDiagram(createCloudHaTemplate("GENERIC_INFRASTRUCTURE"), "CLOUD_INFRASTRUCTURE")).toEqual([])
    expect(createCloudHaTemplate("GOOGLE_CLOUD").edges).toEqual(gcp.edges)

    const awsZones = aws.nodes.filter((node) => node.id.startsWith("ha-aws-az-"))
    const awsInstances = aws.nodes.filter((node) => node.id.startsWith("ha-aws-ec2-"))
    expect(awsZones).toHaveLength(3)
    expect(awsInstances).toHaveLength(3)
    expect(awsInstances.every((node) => node.data.groupIds?.includes("ha-aws-asg"))).toBe(true)
    expect(aws.edges.filter((edge) => edge.data?.relation === "management")).toHaveLength(4)

    const gcpZones = gcp.nodes.filter((node) => node.id.startsWith("ha-gcp-zone-"))
    const gcpInstances = gcp.nodes.filter((node) => node.id.startsWith("ha-gcp-vm-"))
    expect(gcpZones).toHaveLength(3)
    expect(gcpInstances).toHaveLength(3)
    expect(gcpInstances.every((node) => node.data.groupIds?.includes("ha-gcp-mig"))).toBe(true)
    expect(gcp.edges.filter((edge) => edge.data?.relation === "management")).toHaveLength(3)
  })
})

describe("cloud relations and properties", () => {
  it("defines every requested relation type with category and visual style", () => {
    const kinds = CLOUD_RELATION_DEFINITIONS.map((definition) => definition.kind)
    expect(kinds).toEqual(
      expect.arrayContaining([
        "https",
        "http",
        "tcp",
        "udp",
        "grpc",
        "amqp",
        "jdbc",
        "websocket",
        "pubsub",
        "messageQueue",
        "privateNetwork",
        "vpn",
        "synchronization",
        "asyncCommunication",
      ]),
    )
    expect(CLOUD_RELATION_DEFINITIONS.every((definition) => definition.engines.length === 1)).toBe(true)
  })

  it("validates management, database and duplicate connections", () => {
    const template = createAwsHaTemplate()
    const nodes = template.nodes
    const fromAsg = { source: "ha-aws-asg", target: "ha-aws-ec2-a" }
    const betweenInstances = { source: "ha-aws-ec2-a", target: "ha-aws-ec2-b" }

    expect(validateCloudConnection(fromAsg, nodes, [], "management")).toBeNull()
    expect(validateCloudConnection(betweenInstances, nodes, [], "jdbc")).toMatch(/base de datos/)
    expect(
      validateCloudConnection(
        { source: "ha-aws-alb", target: "ha-aws-target-group" },
        nodes,
        template.edges,
        "https",
      ),
    ).toMatch(/ya existe/)
  })

  it("validates required, numeric and enum properties", () => {
    expect(validateCloudProperties(AWS_EC2, { name: "" })).toContain("El campo Name es obligatorio.")
    expect(validateCloudProperties(AWS_EC2, { name: "web", port: 70000 })).toEqual([])
    expect(
      validateCloudProperties("aws.load-balancing.application-load-balancer", {
        name: "alb",
        port: 70000,
      }),
    ).toContain("El campo Port debe ser menor o igual a 65535.")
    expect(
      validateCloudProperties(AWS_EC2, { name: "web", status: "unknown" }),
    ).toContain("El campo Status tiene un valor no permitido.")
  })
})

describe("cloud grouping", () => {
  it("hides and restores spatial and administrative descendants", () => {
    const root = createCloudNode("generic.logical.group", { x: 0, y: 0 }, { id: "group-1", label: "Group" })
    const boundary = createCloudNode("aws.boundaries.region", { x: 0, y: 0 }, { id: "region-1", parentId: "group-1" })
    const instance = createCloudNode(AWS_EC2, { x: 0, y: 0 }, {
      id: "ec2-1",
      parentId: "region-1",
      groupIds: ["group-1"],
    })
    const unrelated = createCloudNode(AWS_EC2, { x: 0, y: 0 }, { id: "ec2-2" })
    const nodes: DiagramNode[] = [root, boundary, instance, unrelated]

    expect(getCloudDescendantIds(nodes, "group-1").sort()).toEqual(["ec2-1", "region-1"])

    const collapsed = setGroupCollapsed(nodes, "group-1", true)
    expect(collapsed.find((node) => node.id === "group-1")?.data.collapsed).toBe(true)
    expect(collapsed.find((node) => node.id === "region-1")?.hidden).toBe(true)
    expect(collapsed.find((node) => node.id === "ec2-1")?.hidden).toBe(true)
    expect(collapsed.find((node) => node.id === "ec2-2")?.hidden).toBeFalsy()

    const expanded = setGroupCollapsed(collapsed, "group-1", false)
    expect(expanded.find((node) => node.id === "region-1")?.hidden).toBe(false)
    expect(expanded.find((node) => node.id === "ec2-1")?.hidden).toBe(false)
  })

  it("keeps nested descendants hidden while an ancestor group remains collapsed", () => {
    const outer = createCloudNode("generic.logical.group", { x: 0, y: 0 }, {
      id: "outer",
      label: "Outer",
      properties: { name: "Outer" },
    })
    const inner = createCloudNode("generic.logical.group", { x: 0, y: 0 }, {
      id: "inner",
      label: "Inner",
      parentId: "outer",
      groupIds: ["outer"],
      properties: { name: "Inner" },
    })
    const vm = createCloudNode(AWS_EC2, { x: 0, y: 0 }, {
      id: "vm",
      parentId: "inner",
      groupIds: ["inner"],
    })
    const nodes: DiagramNode[] = [outer, inner, vm]

    const outerCollapsed = setGroupCollapsed(nodes, "outer", true)
    expect(outerCollapsed.find((node) => node.id === "inner")?.hidden).toBe(true)
    expect(outerCollapsed.find((node) => node.id === "vm")?.hidden).toBe(true)

    const innerExpanded = setGroupCollapsed(outerCollapsed, "inner", false)
    expect(innerExpanded.find((node) => node.id === "inner")?.data.collapsed).toBe(false)
    expect(innerExpanded.find((node) => node.id === "vm")?.hidden).toBe(true)

    const outerExpanded = setGroupCollapsed(innerExpanded, "outer", false)
    expect(outerExpanded.find((node) => node.id === "vm")?.hidden).toBe(false)
  })
})

describe("cloud persistence", () => {
  it("serializes provider, serviceId, properties, size, hierarchy and relations with schemaVersion 2", () => {
    const snapshot = createGcpHaTemplate()
    snapshot.viewport = { x: 30, y: 40, zoom: 0.9 }
    const document = serializeDiagram("cloud-1", "CLOUD_INFRASTRUCTURE", "GCP HA", snapshot)
    expect(document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)

    const restored = parseDiagram(stringifyDiagram(document))
    expect(restored?.schemaVersion).toBe(2)
    expect(restored?.engine).toBe("CLOUD_INFRASTRUCTURE")
    expect(restored?.snapshot.viewport).toEqual({ x: 30, y: 40, zoom: 0.9 })
    expect(restored?.snapshot.nodes).toHaveLength(snapshot.nodes.length)
    expect(restored?.snapshot.edges).toHaveLength(snapshot.edges.length)

    const vm = restored?.snapshot.nodes.find((node) => node.id === "ha-gcp-vm-a")
    expect(vm?.data.provider).toBe("GOOGLE_CLOUD")
    expect(vm?.data.serviceId).toBe("gcp.compute.vm-instance")
    expect(vm?.data.nodeType).toBe("cloudResource")
    expect(vm?.data.properties?.zone).toBe("us-central1-a")
    expect(vm?.data.size).toEqual({ width: 230, height: 104 })
    expect(vm?.data.parentId).toBe("ha-gcp-zone-a")
    expect(vm?.data.groupIds).toEqual(["ha-gcp-mig"])
    expect(vm?.parentId).toBe("ha-gcp-zone-a")
    expect(restored?.snapshot.edges[0]?.data?.protocol).toBe("HTTPS")
    expect(restored?.snapshot.edges[0]?.data?.relationCategory).toBe("communication")
  })

  it("restores legacy v1 documents without schemaVersion", () => {
    const raw = JSON.stringify({
      version: 1,
      id: "legacy-1",
      engine: "CLOUD_INFRASTRUCTURE",
      name: "Legacy cloud",
      savedAt: "2026-01-01T00:00:00.000Z",
      snapshot: {
        nodes: [
          {
            id: "legacy-ec2",
            type: "cloudResource",
            position: { x: 1, y: 2 },
            data: {
              label: "web",
              provider: "AWS",
              serviceId: AWS_EC2,
              nodeType: "cloudResource",
              properties: { name: "web", status: "running" },
              size: { width: 200, height: 100 },
            },
          },
        ],
        edges: [],
        viewport: null,
      },
    })

    const restored = parseDiagram(raw)
    expect(restored?.schemaVersion).toBe(1)
    expect(restored?.snapshot.nodes[0]?.data.serviceId).toBe(AWS_EC2)
    expect(restored?.snapshot.nodes[0]?.data.size).toEqual({ width: 200, height: 100 })
    expect(restored?.snapshot.nodes[0]?.data.groupIds).toEqual([])
  })
})
