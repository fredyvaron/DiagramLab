import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react"
import { ChevronDown, ChevronRight, Layers3 } from "lucide-react"

import { CloudIcon } from "@/components/diagram/CloudIcon"
import { getCloudProviderDefinition, tryGetCloudServiceDefinition } from "@/features/diagram/cloud/catalog"
import { cn } from "@/lib/utils"
import type { CloudServiceStatus, DiagramNode } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

const HANDLE_CLASS =
  "!h-2.5 !w-2.5 !border-2 !border-white !bg-slate-400 !shadow-sm"

const STATUS_STYLES: Record<CloudServiceStatus, string> = {
  running: "bg-emerald-50 text-emerald-700",
  stopped: "bg-slate-100 text-slate-600",
  warning: "bg-amber-50 text-amber-700",
  unknown: "bg-slate-100 text-slate-500",
}

function StatusBadge({ status }: { status?: CloudServiceStatus }) {
  if (!status || status === "unknown") return null
  return (
    <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase", STATUS_STYLES[status])}>
      {status}
    </span>
  )
}

function getServiceName(data: DiagramNode["data"]): string {
  return tryGetCloudServiceDefinition(data.serviceId)?.name ?? data.label
}

function getProviderLabel(data: DiagramNode["data"]): string {
  return data.provider ? getCloudProviderDefinition(data.provider).shortLabel : "CLOUD"
}

export function CloudResourceNode({ id, data, selected }: NodeProps<DiagramNode>) {
  const setGroupCollapsed = useDiagramStore((state) => state.setGroupCollapsed)
  const definition = tryGetCloudServiceDefinition(data.serviceId)
  const isManagedGroup = Boolean(definition?.capabilities.includes("managedGroup"))
  const collapsed = Boolean(data.collapsed)

  return (
    <div
      className={cn(
        "relative h-full min-h-[96px] w-full overflow-hidden rounded-xl border bg-white shadow-soft transition-all",
        selected ? "border-primary ring-2 ring-primary/20" : "border-slate-200",
      )}
    >
      <Handle type="target" position={Position.Left} className={HANDLE_CLASS} />
      <div className="flex h-full flex-col justify-center gap-1.5 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50">
            <CloudIcon path={data.iconPath} name={getServiceName(data)} className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                {getServiceName(data)}
              </p>
              <StatusBadge status={data.status} />
            </div>
            <p className="truncate text-sm font-semibold text-slate-800">
              {data.customName || data.label}
            </p>
          </div>
        </div>
        {data.summary && (
          <p className="truncate text-[10px] text-muted-foreground" title={data.summary}>
            {data.summary}
          </p>
        )}
        {isManagedGroup && (
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
              {data.instanceCount ?? 0} instancias
            </span>
            <button
              type="button"
              className="nodrag rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted"
              onClick={(event) => {
                event.stopPropagation()
                setGroupCollapsed(id, !collapsed)
              }}
            >
              {collapsed ? "Expandir" : "Contraer"}
            </button>
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Right} className={HANDLE_CLASS} />
    </div>
  )
}

export function CloudBoundaryNode({ id, data, selected }: NodeProps<DiagramNode>) {
  const updateNodeSize = useDiagramStore((state) => state.updateNodeSize)

  return (
    <div
      className={cn(
        "relative h-full w-full rounded-2xl border-2 border-dashed bg-slate-50/50 shadow-sm transition-all",
        selected ? "border-primary bg-primary/5" : "border-slate-300",
      )}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={220}
        minHeight={160}
        onResizeEnd={(_, params) =>
          updateNodeSize(id, {
            width: Math.round(params.width),
            height: Math.round(params.height),
          })
        }
      />
      <Handle type="target" position={Position.Top} className={HANDLE_CLASS} />
      <Handle type="target" position={Position.Left} className={HANDLE_CLASS} />
      <Handle type="source" position={Position.Right} className={HANDLE_CLASS} />
      <Handle type="source" position={Position.Bottom} className={HANDLE_CLASS} />
      <div className="absolute left-3 top-2 flex items-center gap-2 rounded-md bg-white/90 px-2 py-1 shadow-sm">
        <CloudIcon path={data.iconPath} name={getServiceName(data)} className="h-5 w-5" />
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
            {getServiceName(data)} · {getProviderLabel(data)}
          </p>
          <p className="max-w-[220px] truncate text-xs font-semibold text-slate-800">
            {data.customName || data.label}
          </p>
        </div>
      </div>
      {data.summary && (
        <p className="absolute bottom-2 left-3 max-w-[70%] truncate text-[10px] text-muted-foreground">
          {data.summary}
        </p>
      )}
    </div>
  )
}

export function CloudGroupNode({ id, data, selected }: NodeProps<DiagramNode>) {
  const setGroupCollapsed = useDiagramStore((state) => state.setGroupCollapsed)
  const updateNodeSize = useDiagramStore((state) => state.updateNodeSize)
  const collapsed = Boolean(data.collapsed)

  return (
    <div
      className={cn(
        "relative h-full w-full rounded-xl border-2 bg-violet-50/40 shadow-sm transition-all",
        selected ? "border-violet-500 ring-2 ring-violet-200" : "border-violet-200",
      )}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={200}
        minHeight={140}
        onResizeEnd={(_, params) =>
          updateNodeSize(id, {
            width: Math.round(params.width),
            height: Math.round(params.height),
          })
        }
      />
      <Handle type="target" position={Position.Left} className={HANDLE_CLASS} />
      <Handle type="target" position={Position.Top} className={HANDLE_CLASS} />
      <Handle type="source" position={Position.Right} className={HANDLE_CLASS} />
      <Handle type="source" position={Position.Bottom} className={HANDLE_CLASS} />
      <div className="absolute left-2 top-2 flex items-center gap-2 rounded-md bg-white/95 px-2 py-1 shadow-sm">
        <Layers3 className="h-3.5 w-3.5 text-violet-500" />
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-wide text-violet-500">Logical group</p>
          <p className="max-w-[200px] truncate text-xs font-semibold">{data.customName || data.label}</p>
        </div>
        <button
          type="button"
          className="nodrag rounded p-0.5 text-muted-foreground hover:bg-muted"
          aria-label={collapsed ? "Expandir grupo" : "Colapsar grupo"}
          onClick={(event) => {
            event.stopPropagation()
            setGroupCollapsed(id, !collapsed)
          }}
        >
          {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>
      {collapsed && (
        <p className="absolute bottom-2 left-3 text-[10px] font-medium text-violet-600">
          Grupo contraído · los hijos están ocultos
        </p>
      )}
    </div>
  )
}

export function CloudConnectorNode({ data, selected }: NodeProps<DiagramNode>) {
  return (
    <div
      className={cn(
        "relative flex h-full w-full items-center justify-center rounded-lg border bg-amber-50/80 px-2 shadow-sm",
        selected ? "border-amber-500 ring-2 ring-amber-200" : "border-amber-200",
      )}
    >
      <Handle type="target" position={Position.Left} className={HANDLE_CLASS} />
      <div className="text-center">
        <p className="text-[9px] font-bold uppercase tracking-wide text-amber-600">Connector</p>
        <p className="max-w-[140px] truncate text-xs font-semibold text-slate-800">
          {data.customName || data.label}
        </p>
        <p className="truncate text-[10px] text-muted-foreground">
          {String(data.properties?.relation ?? "manages")}
        </p>
      </div>
      <Handle type="source" position={Position.Right} className={HANDLE_CLASS} />
    </div>
  )
}
