import { type NodeProps } from "@xyflow/react"
import { Cloud, Database, Globe, ListOrdered, Network, Server, Waypoints } from "lucide-react"

import { NodeShell } from "@/components/diagram/nodes/NodeShell"
import type { DiagramNode } from "@/features/diagram/types"

function Description({ value }: { value?: string }) {
  if (!value) return null
  return <p className="text-[11px] leading-snug text-muted-foreground">{value}</p>
}

export function ApiGatewayNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Network} badge="API Gateway" tone="indigo">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function MicroserviceNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Waypoints} badge="Microservice" tone="violet">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function DatabaseNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Database} badge="Database" tone="emerald">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function ExternalApiNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Globe} badge="External API" tone="sky">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function QueueNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={ListOrdered} badge="Queue" tone="amber">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function ServerNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Server} badge="Server" tone="slate">
      <Description value={data.description} />
    </NodeShell>
  )
}

export function CloudComponentNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell data={data} selected={selected} icon={Cloud} badge="Cloud Component" tone="sky">
      <Description value={data.description} />
    </NodeShell>
  )
}
