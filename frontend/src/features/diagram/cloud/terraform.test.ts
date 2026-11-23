import { describe, expect, it } from "vitest"

import { createAwsHaTemplate, createCloudEdge, createCloudNode } from "@/features/diagram/cloud/factories"
import { toSafeFileName } from "@/features/diagram/exportFiles"
import {
  escapeHclString,
  generateCloudTerraform,
  sanitizeResourceName,
} from "@/features/diagram/cloud/terraform"
import type { DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"

function snapshot(nodes: DiagramNode[], edges: DiagramEdge[] = []): DiagramSnapshot {
  return { nodes, edges, viewport: null }
}

function awsSnapshot(): DiagramSnapshot {
  const vpc = createCloudNode("aws.networking.vpc", { x: 0, y: 0 }, {
    id: "vpc-1",
    label: "main-vpc",
    customName: "main-vpc",
    properties: { name: "main-vpc", cidrBlock: "10.0.0.0/16", region: "us-east-1" },
  })
  const subnet = createCloudNode("aws.networking.private-subnet", { x: 0, y: 0 }, {
    id: "subnet-1",
    parentId: "vpc-1",
    label: "app-subnet",
    properties: { name: "app-subnet", cidrBlock: "10.0.1.0/24", availabilityZone: "us-east-1a" },
  })
  const instance = createCloudNode("aws.compute.ec2-instance", { x: 0, y: 0 }, {
    id: "ec2-1",
    parentId: "subnet-1",
    label: "web-01",
    properties: { name: "web-01", instanceType: "t3.medium", imageId: "ami-123" },
  })
  return snapshot([vpc, subnet, instance])
}

describe("generador de Terraform cloud", () => {
  it("genera recursos AWS, referencias por jerarquía y nombres sanitizados", () => {
    const hcl = generateCloudTerraform(awsSnapshot())

    expect(hcl).toContain('resource "aws_vpc" "main_vpc"')
    expect(hcl).toContain('resource "aws_subnet" "app_subnet"')
    expect(hcl).toContain('resource "aws_instance" "web_01"')
    expect(hcl).toContain("vpc_id = aws_vpc.main_vpc.id")
    expect(hcl).toContain("subnet_id = aws_subnet.app_subnet.id")
    expect(hcl).toContain('instance_type = "t3.medium"')
    expect(hcl).toContain('ami = "ami-123"')
    expect(hcl).toContain('output "main_vpc_id" {')
    expect(hcl).toContain("value       = aws_vpc.main_vpc.id")
    expect(hcl).toContain('variable "region" {')
    expect(hcl).toContain("region = var.region")
    expect(hcl).not.toContain('resource "aws_vpc" "main-vpc"')
  })

  it("respeta las opciones de proyecto y región", () => {
    const hcl = generateCloudTerraform(awsSnapshot(), {
      projectName: "diag-prod",
      region: "eu-west-1",
    })

    expect(hcl).toContain("default     = \"eu-west-1\"")
    expect(hcl).toContain('project = "diag-prod"')
    expect(hcl).toContain("# Proyecto: diag-prod")
  })

  it("genera recursos de Google Cloud con referencias self_link", () => {
    const network = createCloudNode("gcp.networking.vpc-network", { x: 0, y: 0 }, {
      id: "gcp-vpc",
      label: "app-network",
      properties: { name: "app-network", cidrBlock: "10.0.0.0/16" },
    })
    const subnetwork = createCloudNode("gcp.networking.subnet", { x: 0, y: 0 }, {
      id: "gcp-subnet",
      parentId: "gcp-vpc",
      label: "app-subnet",
      properties: { name: "app-subnet", cidrBlock: "10.0.1.0/24" },
    })
    const instance = createCloudNode("gcp.compute.vm-instance", { x: 0, y: 0 }, {
      id: "gcp-vm",
      parentId: "gcp-subnet",
      label: "web-01",
      properties: { name: "web-01", machineType: "e2-medium", zone: "us-central1-a" },
    })

    const hcl = generateCloudTerraform(snapshot([network, subnetwork, instance]))

    expect(hcl).toContain('resource "google_compute_network" "app_network"')
    expect(hcl).toContain('resource "google_compute_subnetwork" "app_subnet"')
    expect(hcl).toContain('resource "google_compute_instance" "web_01"')
    expect(hcl).toContain("network = google_compute_network.app_network.self_link")
    expect(hcl).toContain("subnetwork = google_compute_subnetwork.app_subnet.self_link")
    expect(hcl).toContain('machine_type = "e2-medium"')
    expect(hcl).toContain('provider "google" {')
  })

  it("emite los servicios desconocidos solo como comentario", () => {
    const unknown: DiagramNode = {
      id: "nodo-futuro",
      type: "cloudResource",
      position: { x: 0, y: 0 },
      data: {
        label: "Servicio futuro",
        provider: "AWS",
        serviceId: "aws.compute.no-existe",
        properties: { name: "Servicio futuro" },
      },
    }

    const hcl = generateCloudTerraform(snapshot([unknown]))

    expect(hcl).toContain("# Recurso cloud no mapeado: aws.compute.no-existe")
    expect(hcl).not.toContain("resource ")
  })

  it("escapa comillas, barras e interpolaciones en cadenas HCL", () => {
    const tricky = 'vp"c\\x${var.region}'
    const node = createCloudNode("aws.networking.vpc", { x: 0, y: 0 }, {
      id: "vpc-tricky",
      label: tricky,
      properties: { name: tricky, cidrBlock: "10.0.0.0/16" },
    })

    const hcl = generateCloudTerraform(snapshot([node]))

    expect(escapeHclString('a"b\\c')).toBe('a\\"b\\\\c')
    expect(hcl).toContain(`name = "${escapeHclString(tricky)}"`)
    expect(hcl).toContain("$${var.region}")
  })

  it("es determinista aunque cambie el orden de nodos y conexiones", () => {
    const base = awsSnapshot()
    const edges = [
      createCloudEdge({ source: "vpc-1", target: "subnet-1" }, "privateNetwork", { id: "edge-1" }),
      createCloudEdge({ source: "subnet-1", target: "ec2-1" }, "tcp", { id: "edge-2" }),
    ]
    const first = generateCloudTerraform({ ...base, edges })
    const second = generateCloudTerraform({
      nodes: [...base.nodes].reverse(),
      edges: [...edges].reverse(),
      viewport: null,
    })

    expect(second).toBe(first)
    expect(sanitizeResourceName("VPC Principal")).toBe("vpc_principal")
    expect(sanitizeResourceName("2-node")).toBe("r_2_node")
  })

  it("usa count solo cuando el modelo declara varias instancias", () => {
    const scaled = createCloudNode("aws.compute.ec2-instance", { x: 0, y: 0 }, {
      id: "ec2-scaled",
      label: "web",
      instanceCount: 3,
      properties: { name: "web", instanceType: "t3.small" },
    })
    const single = createCloudNode("aws.compute.ec2-instance", { x: 0, y: 0 }, {
      id: "ec2-single",
      label: "web",
      properties: { name: "web", instanceType: "t3.small" },
    })

    const scaledHcl = generateCloudTerraform(snapshot([scaled]))
    const singleHcl = generateCloudTerraform(snapshot([single]))

    expect(scaledHcl).toContain("count = 3")
    expect(scaledHcl).toContain('name = "web-${count.index}"')
    expect(singleHcl).not.toMatch(/\n  count = /)
    expect(singleHcl).not.toContain("${count.index}")
  })

  it("representa la plantilla HA con capacidades y dependencias conocidas", () => {
    const hcl = generateCloudTerraform(createAwsHaTemplate())

    expect(hcl).toContain("desired_capacity = 3")
    expect(hcl).toContain("target_group_arns = [aws_lb_target_group.web_targets.arn]")
    expect(hcl).toContain("depends_on = [aws_autoscaling_group.web_asg]")
    expect(hcl).not.toMatch(/\n  count = /)
  })

  it("asigna las extensiones .tf y .md a los nuevos formatos", () => {
    expect(toSafeFileName("infra principal", "terraform")).toBe("infra-principal.tf")
    expect(toSafeFileName("auditoria.md", "review")).toBe("auditoria.md")
  })
})
