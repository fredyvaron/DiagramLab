import { type NodeProps } from "@xyflow/react"
import { Boxes, Circle, GitBranch, Waypoints } from "lucide-react"

import { NodeShell } from "@/components/diagram/nodes/NodeShell"
import type { DiagramNode } from "@/features/diagram/types"

export function CentralTopicNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell
      data={data}
      selected={selected}
      icon={Circle}
      badge="Central Topic"
      tone="indigo"
      compact
      className="min-w-[190px] border-2 bg-indigo-50/70 px-5 py-3"
    />
  )
}

export function TopicNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell
      data={data}
      selected={selected}
      icon={Waypoints}
      badge="Topic"
      tone="violet"
      compact
    />
  )
}

export function SubtopicNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell
      data={data}
      selected={selected}
      icon={GitBranch}
      badge="Subtopic"
      tone="sky"
      compact
    />
  )
}

export function GenericNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <NodeShell
      data={data}
      selected={selected}
      icon={Boxes}
      badge={data.kindLabel ?? "Elemento"}
      tone="slate"
    />
  )
}
