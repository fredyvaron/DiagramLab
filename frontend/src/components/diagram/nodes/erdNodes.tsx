import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react"
import {
  Braces,
  Code2,
  Database,
  Eye,
  Layers3,
  ListOrdered,
  Table2,
  Zap,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { createErdNodeModel } from "@/features/diagram/database/model"
import type { ErdColumn, ErdNodeKind, ErdNodeModel } from "@/features/diagram/database/types"
import type { DiagramNode } from "@/features/diagram/types"

const handleClass = "!h-2.5 !w-2.5 !border-2 !border-white !bg-emerald-600 !shadow-sm"

function renderType(column: ErdColumn): string {
  let type = column.dataType
  if (column.length !== undefined) type += `(${column.length})`
  else if (column.precision !== undefined) {
    type += column.scale !== undefined
      ? `(${column.precision},${column.scale})`
      : `(${column.precision})`
  }
  return type
}

const ELEMENT_META: Record<ErdNodeKind, { label: string; icon: LucideIcon; accent: string }> = {
  erdDatabase: { label: "DATABASE", icon: Database, accent: "bg-emerald-100 text-emerald-700" },
  erdSchema: { label: "SCHEMA", icon: Layers3, accent: "bg-indigo-100 text-indigo-700" },
  erdTable: { label: "TABLE", icon: Table2, accent: "bg-violet-100 text-violet-700" },
  erdView: { label: "VIEW", icon: Eye, accent: "bg-sky-100 text-sky-700" },
  erdMaterializedView: { label: "MATERIALIZED VIEW", icon: Eye, accent: "bg-sky-100 text-sky-700" },
  erdStoredProcedure: { label: "PROCEDURE", icon: Code2, accent: "bg-amber-100 text-amber-700" },
  erdFunction: { label: "FUNCTION", icon: Braces, accent: "bg-amber-100 text-amber-700" },
  erdTrigger: { label: "TRIGGER", icon: Zap, accent: "bg-amber-100 text-amber-700" },
  erdIndex: { label: "INDEX", icon: ListOrdered, accent: "bg-slate-100 text-slate-700" },
}

function getErdModel(data: DiagramNode["data"], kind: ErdNodeKind): ErdNodeModel {
  return data.erd ?? createErdNodeModel(kind, "POSTGRESQL", { name: data.label })
}

interface ErdNodeViewProps extends NodeProps<DiagramNode> {
  kind: ErdNodeKind
}

function ErdNodeView({ data, selected, kind }: ErdNodeViewProps) {
  const model = getErdModel(data, kind)
  const meta = ELEMENT_META[kind]
  const Icon = meta.icon
  const showColumns =
    !model.collapsed &&
    (kind === "erdTable" || kind === "erdView" || kind === "erdMaterializedView")

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md border bg-white text-slate-900 shadow-sm",
        selected && "shadow-lg ring-2 ring-emerald-500/25",
      )}
      style={{
        borderColor: model.color ?? (selected ? "#059669" : "#cbd5e1"),
        borderWidth: selected ? 2 : 1.4,
      }}
    >
      <NodeResizer
        isVisible={Boolean(selected)}
        minWidth={220}
        minHeight={96}
        lineClassName="!border-emerald-500/60"
        handleClassName="!h-2 !w-2 !rounded-sm !border !border-emerald-600 !bg-white"
      />

      <Handle type="target" position={Position.Left} id="left" className={handleClass} />
      <Handle type="target" position={Position.Top} id="top" className={handleClass} />
      <Handle type="source" position={Position.Right} id="right" className={handleClass} />
      <Handle type="source" position={Position.Bottom} id="bottom" className={handleClass} />

      <div className="flex items-center gap-2 border-b bg-slate-50 px-3 py-2">
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded", meta.accent)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[8px] font-bold tracking-widest text-slate-400">{meta.label}</p>
          <p className="truncate text-[13px] font-bold text-slate-800">
            {model.schema && model.schema !== "public" ? `${model.schema}.` : ""}
            {data.label}
          </p>
        </div>
      </div>

      {showColumns && (
        <div>
          {model.columns.map((column) => (
            <div
              key={column.id}
              className="flex items-center gap-1.5 border-b border-slate-100 px-2 py-1 last:border-b-0"
            >
              <span className="flex w-8 shrink-0 gap-0.5">
                {column.primaryKey && (
                  <span className="rounded bg-amber-100 px-1 text-[8px] font-bold text-amber-700">PK</span>
                )}
                {column.foreignKey && !column.primaryKey && (
                  <span className="rounded bg-sky-100 px-1 text-[8px] font-bold text-sky-700">FK</span>
                )}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate font-mono text-[11px]",
                  column.primaryKey ? "font-bold text-slate-900" : "text-slate-700",
                )}
                title={column.description || undefined}
              >
                {column.name}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-slate-500">{renderType(column)}</span>
              {column.unique && !column.primaryKey && (
                <span className="text-[8px] font-bold text-violet-600">UQ</span>
              )}
              {!column.nullable && !column.primaryKey && (
                <span className="text-[8px] font-bold text-rose-500">NN</span>
              )}
            </div>
          ))}
          {model.columns.length === 0 && (
            <p className="px-3 py-2 text-[10px] italic text-slate-400">Sin columnas</p>
          )}
        </div>
      )}

      {!showColumns && !model.collapsed && (
        <div className="px-3 py-2">
          <p className="line-clamp-2 text-[11px] text-slate-500">
            {model.description || model.definition || "Elemento del modelo de base de datos."}
          </p>
          {model.indexes.length > 0 && (
            <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
              {model.indexes.map((index) => index.name).join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export function ErdDatabaseNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdDatabase" />
}
export function ErdSchemaNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdSchema" />
}
export function ErdTableNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdTable" />
}
export function ErdViewNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdView" />
}
export function ErdMaterializedViewNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdMaterializedView" />
}
export function ErdStoredProcedureNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdStoredProcedure" />
}
export function ErdFunctionNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdFunction" />
}
export function ErdTriggerNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdTrigger" />
}
export function ErdIndexNode(props: NodeProps<DiagramNode>) {
  return <ErdNodeView {...props} kind="erdIndex" />
}
