import { describe, expect, it } from "vitest"

import type { CloudPropertyValue } from "@/features/diagram/cloud/types"
import { createCloudEdge, createCloudNode, type CreateCloudNodeOptions } from "@/features/diagram/cloud/factories"
import { createErdColumn, createErdNodeModel } from "@/features/diagram/database/model"
import { createErdEdge, createErdNode } from "@/features/diagram/database/factories"
import { createUmlNode } from "@/features/diagram/uml/factories"
import { reviewArchitecture, type ReviewFinding } from "@/features/diagram/review"
import type { DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"

function snapshot(nodes: DiagramNode[], edges: DiagramEdge[] = []): DiagramSnapshot {
  return { nodes, edges, viewport: null }
}

function cloudNode(
  id: string,
  serviceId: string,
  properties: Record<string, CloudPropertyValue>,
  options: Partial<CreateCloudNodeOptions> = {},
): DiagramNode {
  return createCloudNode(serviceId, { x: 0, y: 0 }, { ...options, id, properties })
}

function idsOf(findings: ReviewFinding[]): string[] {
  return findings.map((finding) => finding.id)
}

function severityRank(finding: ReviewFinding): number {
  if (finding.severity === "critical") return 0
  if (finding.severity === "warning") return 1
  return 2
}

describe("auditoría determinista de arquitectura", () => {
  it("detecta bases de datos sin HA y expuestas", () => {
    const database = cloudNode("db-1", "aws.databases.rds", {
      name: "orders-db",
      engine: "postgres",
      highAvailability: false,
      publiclyAccessible: true,
    })

    const findings = reviewArchitecture(snapshot([database]), "CLOUD_INFRASTRUCTURE")

    expect(idsOf(findings)).toContain("cloud-database-no-ha")
    expect(idsOf(findings)).toContain("cloud-database-exposed")
    expect(findings[0]?.severity).toBe("critical")
    expect(findings.every((finding) => finding.detail.length > 0)).toBe(true)
  })

  it("advierte de instancias aisladas y balanceadores sin health check", () => {
    const vpc = cloudNode("vpc-1", "aws.networking.vpc", { name: "vpc", region: "us-east-1" })
    const instance = cloudNode(
      "ec2-1",
      "aws.compute.ec2-instance",
      { name: "web", instanceType: "t3.micro" },
      { parentId: "vpc-1" },
    )
    const loadBalancer = cloudNode(
      "lb-1",
      "aws.load-balancing.application-load-balancer",
      { name: "web-lb", protocol: "HTTPS", port: 443 },
      { parentId: "vpc-1" },
    )

    const findings = reviewArchitecture(snapshot([vpc, instance, loadBalancer]), "CLOUD_INFRASTRUCTURE")

    expect(idsOf(findings)).toContain("cloud-single-instance-no-lb")
    expect(idsOf(findings)).toContain("cloud-lb-no-health-check")
  })

  it("detecta almacenamiento sin cifrar y recursos sin región", () => {
    const bucket = cloudNode("s3-1", "aws.storage.s3", {
      name: "assets",
      encrypted: false,
      storageClass: "STANDARD",
    })

    const findings = reviewArchitecture(snapshot([bucket]), "CLOUD_INFRASTRUCTURE")

    expect(idsOf(findings)).toContain("cloud-storage-unencrypted")
    expect(idsOf(findings)).toContain("cloud-resource-no-region")
  })

  it("revisa relaciones ERD sin FK y columnas sin tipo", () => {
    const users = createErdNode("erdTable", 0, 0, {
      id: "erd-users",
      label: "USERS",
      model: createErdNodeModel("erdTable", "POSTGRESQL", {
        name: "USERS",
        columns: [createErdColumn({ id: "u-id", name: "id", dataType: "BIGINT", primaryKey: true })],
      }),
    })
    const orders = createErdNode("erdTable", 0, 0, {
      id: "erd-orders",
      label: "ORDERS",
      model: createErdNodeModel("erdTable", "POSTGRESQL", {
        name: "ORDERS",
        columns: [
          createErdColumn({ id: "o-id", name: "id", dataType: "BIGINT" }),
          createErdColumn({ id: "o-user", name: "user_id", dataType: "  ", foreignKey: true }),
        ],
      }),
    })
    const edge = createErdEdge(
      { source: "erd-users", target: "erd-orders" },
      "oneToMany",
      { id: "erd-edge-1", sourceColumnId: "u-id", targetColumnId: "o-user" },
    )
    const relation = edge.data?.erd
    if (relation) relation.foreignKey = false

    const findings = reviewArchitecture(snapshot([users, orders], [edge]), "DATABASE_ERD")

    expect(idsOf(findings)).toContain("erd-fk-missing")
    expect(idsOf(findings)).toContain("erd-column-no-type")
    expect(findings.find((item) => item.id === "erd-column-no-type")?.nodeId).toBe("erd-orders")
  })

  it("advierte de clases UML sin atributos", () => {
    const emptyClass = createUmlNode("class", 0, 0, { id: "uml-empty", label: "Empty" })

    const findings = reviewArchitecture(snapshot([emptyClass]), "UML_CLASS")

    expect(idsOf(findings)).toContain("uml-class-no-attributes")
    expect(findings.find((item) => item.id === "uml-class-no-attributes")?.nodeId).toBe("uml-empty")
  })

  it("marca nodos sin conexiones ni contenedor como huérfanos", () => {
    const lonely = cloudNode("vpc-lonely", "aws.networking.vpc", {
      name: "vpc",
      region: "us-east-1",
    })

    const findings = reviewArchitecture(snapshot([lonely]), "CLOUD_INFRASTRUCTURE")

    expect(idsOf(findings)).toContain("orphan-node")
    expect(findings.find((item) => item.id === "orphan-node")?.severity).toBe("info")
  })

  it("no genera hallazgos en una arquitectura cloud bien formada", () => {
    const vpc = cloudNode("vpc-1", "aws.networking.vpc", {
      name: "vpc",
      region: "us-east-1",
      cidrBlock: "10.0.0.0/16",
    })
    const subnet = cloudNode(
      "subnet-1",
      "aws.networking.private-subnet",
      { name: "private-subnet", cidrBlock: "10.0.1.0/24" },
      { parentId: "vpc-1" },
    )
    const securityGroup = cloudNode(
      "sg-1",
      "aws.security.security-group",
      { name: "web-sg", ports: ["443"] },
      { parentId: "vpc-1" },
    )
    const loadBalancer = cloudNode(
      "lb-1",
      "aws.load-balancing.application-load-balancer",
      { name: "web-lb", protocol: "HTTPS", port: 443, healthCheck: "/health" },
      { parentId: "vpc-1" },
    )
    const instance = cloudNode(
      "ec2-1",
      "aws.compute.ec2-instance",
      { name: "web", instanceType: "t3.micro" },
      { parentId: "subnet-1" },
    )
    const database = cloudNode(
      "db-1",
      "aws.databases.rds",
      {
        name: "orders-db",
        engine: "postgres",
        highAvailability: true,
        securityGroupId: "sg-1",
        vpcId: "vpc-1",
      },
      { parentId: "subnet-1" },
    )
    const bucket = cloudNode(
      "s3-1",
      "aws.storage.s3",
      { name: "assets", encrypted: true },
      { parentId: "vpc-1" },
    )
    const edges = [
      createCloudEdge({ source: "lb-1", target: "ec2-1" }, "https", { id: "edge-1" }),
      createCloudEdge({ source: "ec2-1", target: "db-1" }, "jdbc", { id: "edge-2" }),
    ]

    const findings = reviewArchitecture(
      snapshot([vpc, subnet, securityGroup, loadBalancer, instance, database, bucket], edges),
      "CLOUD_INFRASTRUCTURE",
    )

    expect(findings).toEqual([])
  })

  it("ordena por severidad y mantiene el resultado estable", () => {
    const database = cloudNode("db-1", "aws.databases.rds", {
      name: "orders-db",
      highAvailability: false,
      publiclyAccessible: true,
    })
    const bucket = cloudNode("s3-1", "aws.storage.s3", { name: "assets", encrypted: false })
    const base = snapshot([database, bucket])

    const findings = reviewArchitecture(base, "CLOUD_INFRASTRUCTURE")
    const reversed = reviewArchitecture(
      { nodes: [...base.nodes].reverse(), edges: [...base.edges].reverse(), viewport: null },
      "CLOUD_INFRASTRUCTURE",
    )

    expect(reversed).toEqual(findings)
    expect(findings.map(severityRank)).toEqual([...findings.map(severityRank)].sort((a, b) => a - b))
  })
})
