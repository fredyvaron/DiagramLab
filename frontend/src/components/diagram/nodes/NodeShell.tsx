import type { ReactNode } from "react"
import { Handle, Position } from "@xyflow/react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import type { DiagramNodeData } from "@/features/diagram/types"

export type NodeTone = "indigo" | "violet" | "sky" | "emerald" | "amber" | "slate"

const TONES: Record<NodeTone, { icon: string; badge: string; handle: string }> = {
  indigo: {
    icon: "bg-indigo-100 text-indigo-600",
    badge: "bg-indigo-50 text-indigo-700",
    handle: "!bg-indigo-500",
  },
  violet: {
    icon: "bg-violet-100 text-violet-600",
    badge: "bg-violet-50 text-violet-700",
    handle: "!bg-violet-500",
  },
  sky: {
    icon: "bg-sky-100 text-sky-600",
    badge: "bg-sky-50 text-sky-700",
    handle: "!bg-sky-500",
  },
  emerald: {
    icon: "bg-emerald-100 text-emerald-600",
    badge: "bg-emerald-50 text-emerald-700",
    handle: "!bg-emerald-500",
  },
  amber: {
    icon: "bg-amber-100 text-amber-600",
    badge: "bg-amber-50 text-amber-700",
    handle: "!bg-amber-500",
  },
  slate: {
    icon: "bg-slate-100 text-slate-600",
    badge: "bg-slate-50 text-slate-700",
    handle: "!bg-slate-500",
  },
}

interface NodeShellProps {
  data: DiagramNodeData
  selected?: boolean
  icon: LucideIcon
  badge: string
  tone?: NodeTone
  compact?: boolean
  className?: string
  children?: ReactNode
}

const handleClass =
  "!h-2.5 !w-2.5 !border-2 !border-white !shadow-sm"

export function NodeShell({
  data,
  selected = false,
  icon: Icon,
  badge,
  tone = "slate",
  compact = false,
  className,
  children,
}: NodeShellProps) {
  const colors = TONES[tone]

  if (compact) {
    return (
      <div
        className={cn(
          "relative flex min-w-[150px] items-center gap-2 rounded-full border bg-white px-4 py-2.5 shadow-soft transition-all",
          selected ? "border-primary ring-2 ring-primary/20" : "border-slate-200",
          className,
        )}
      >
        <Handle
          type="target"
          position={Position.Left}
          className={cn(handleClass, colors.handle)}
        />
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-full", colors.icon)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">{data.label}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            {badge}
          </p>
        </div>
        <Handle
          type="source"
          position={Position.Right}
          className={cn(handleClass, colors.handle)}
        />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative min-w-[180px] overflow-hidden rounded-xl border bg-white shadow-soft transition-all",
        selected ? "border-primary ring-2 ring-primary/20" : "border-slate-200",
        className,
      )}
    >
      <Handle type="target" position={Position.Left} className={cn(handleClass, colors.handle)} />
      <div className="flex items-center gap-2.5 border-b px-3 py-2.5">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", colors.icon)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className={cn("inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide", colors.badge)}>
            {badge}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">{data.label}</p>
        </div>
      </div>
      {children && <div className="px-3 py-2">{children}</div>}
      <Handle type="source" position={Position.Right} className={cn(handleClass, colors.handle)} />
    </div>
  )
}
