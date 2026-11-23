import { useEffect } from "react"
import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react"
import { ChevronDown, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  formatUmlAttribute,
  formatUmlConstant,
  formatUmlMethod,
  estimateUmlSize,
  getUmlModel,
} from "@/features/diagram/uml/format"
import type { UmlElementKind } from "@/features/diagram/uml/types"
import type { DiagramNode } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

interface UmlNodeViewProps extends NodeProps<DiagramNode> {
  kind: UmlElementKind
}

const handleClass =
  "!h-2.5 !w-2.5 !border-2 !border-white !bg-slate-500 !shadow-sm"

function UmlNodeView({ id, data, selected, kind }: UmlNodeViewProps) {
  const model = getUmlModel(data, kind)
  const updateNodeData = useDiagramStore((state) => state.updateNodeData)
  const updateNodeSize = useDiagramStore((state) => state.updateNodeSize)

  useEffect(() => {
    if (!model.autoSize) return
    const next = estimateUmlSize(model, data.label)
    const current = data.size
    if (!current || Math.abs(current.width - next.width) > 1 || Math.abs(current.height - next.height) > 1) {
      updateNodeSize(id, next)
    }
  }, [id, data.label, data.size, model, updateNodeSize])

  const size = data.size ?? estimateUmlSize(model, data.label)
  const isEnum = model.kind === "enum" || model.kind === "enumeration"
  const isPackage = model.kind === "package"
  const isAbstract = model.kind === "abstractClass"
  const attributeLines = isEnum
    ? model.constants.map(formatUmlConstant)
    : isPackage
      ? model.containedTypes
      : model.attributes.map(formatUmlAttribute)
  const methodLines = isEnum || isPackage ? [] : model.methods.map(formatUmlMethod)

  const borderColor = model.color ?? (selected ? "#6366f1" : "#cbd5e1")

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-sm border bg-white text-slate-900 shadow-sm transition-shadow",
        selected && "shadow-lg ring-2 ring-primary/25",
      )}
      style={{
        width: size.width,
        minHeight: size.height,
        borderColor,
        borderWidth: selected ? 2 : 1.4,
      }}
    >
      <NodeResizer
        isVisible={Boolean(selected)}
        minWidth={180}
        minHeight={96}
        lineClassName="!border-primary/60"
        handleClassName="!h-2 !w-2 !rounded-sm !border !border-primary !bg-white"
      />

      <Handle type="target" position={Position.Left} id="left" className={handleClass} />
      <Handle type="target" position={Position.Top} id="top" className={handleClass} />
      <Handle type="source" position={Position.Right} id="right" className={handleClass} />
      <Handle type="source" position={Position.Bottom} id="bottom" className={handleClass} />

      {model.compartments.name && (
        <div
          className="relative flex flex-col items-center justify-center border-b px-5 py-2 text-center"
          style={{
            borderColor,
            backgroundColor: model.headerColor ?? "#ffffff",
          }}
        >
          <button
            type="button"
            className="nodrag absolute right-1.5 top-1.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={model.collapsed ? "Expandir clase" : "Colapsar clase"}
            onClick={() =>
              updateNodeData(id, {
                uml: { ...model, collapsed: !model.collapsed },
              })
            }
          >
            {model.collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {model.stereotype && (
            <span className="text-[10px] italic text-slate-500">«{model.stereotype}»</span>
          )}
          <span
            className={cn(
              "max-w-full truncate text-[13px] font-bold text-slate-900",
              isAbstract && "italic",
            )}
          >
            {data.label}
          </span>
        </div>
      )}

      {!model.collapsed && model.compartments.attributes && (
        <div className="border-b px-2 py-1.5" style={{ borderColor }}>
          <p className="mb-1 px-1 text-[8px] font-bold uppercase tracking-widest text-slate-400">
            {isEnum ? "Constants" : isPackage ? "Contained types" : "Attributes"}
          </p>
          {attributeLines.length === 0 ? (
            <p className="px-1 text-[10px] italic text-slate-400">—</p>
          ) : (
            attributeLines.map((line, index) => (
              <p key={`${line}-${index}`} className="truncate px-1 font-mono text-[11px] leading-[1.45] text-slate-700">
                {line}
              </p>
            ))
          )}
        </div>
      )}

      {!model.collapsed && model.compartments.methods && methodLines.length > 0 && (
        <div className="px-2 py-1.5">
          <p className="mb-1 px-1 text-[8px] font-bold uppercase tracking-widest text-slate-400">
            Operations
          </p>
          {methodLines.map((line, index) => (
            <p
              key={`${line}-${index}`}
              className={cn(
                "truncate px-1 font-mono text-[11px] leading-[1.45] text-slate-700",
                model.methods[index]?.isAbstract && "italic",
              )}
            >
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export function ClassNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="class" />
}

export function InterfaceNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="interface" />
}

export function AbstractClassNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="abstractClass" />
}

export function EnumNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="enum" />
}

export function EnumerationNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="enumeration" />
}

export function PackageNode(props: NodeProps<DiagramNode>) {
  return <UmlNodeView {...props} kind="package" />
}
