import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react"

import {
  endpointLabelOffset,
  UmlShapeMarker,
} from "@/components/diagram/edges/DynamicMarker"
import { getRelationDefinition } from "@/features/diagram/catalog"
import type { DiagramEdge } from "@/features/diagram/types"
import {
  getUmlRelationVisual,
  isUmlRelationKind,
} from "@/features/diagram/uml/relations"

export function RelationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<DiagramEdge>) {
  const definition = getRelationDefinition(data?.relation ?? "flow")
  const isUml = data?.relation ? isUmlRelationKind(data.relation) : false
  const visual = isUml
    ? getUmlRelationVisual(data!.relation!, data?.uml)
    : null
  const lineStyle = data?.lineStyle ?? "solid"
  const dashArray =
    visual?.dashArray ??
    (data?.color || lineStyle !== "solid"
      ? lineStyle === "dashed"
        ? "8 6"
        : lineStyle === "dotted"
          ? "2 5"
          : definition.dashArray
      : definition.dashArray ?? (data?.animated ? "8 6" : undefined))
  const stroke = visual?.stroke ?? data?.color ?? definition.stroke
  const markerId = `dl-dyn-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`

  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  })

  const details = [data?.protocol, data?.port].filter(Boolean).join(":")
  const directionMark = data?.direction === "bidirectional" ? " ↔ " : ""
  const displayLabel = `${data?.label ?? definition.label}${details ? ` · ${details}` : ""}${directionMark}`.trim()
  const sourceOffset = endpointLabelOffset(sourcePosition)
  const targetOffset = endpointLabelOffset(targetPosition)
  const sourceText = [data?.uml?.sourceRole, data?.uml?.sourceMultiplicity]
    .filter(Boolean)
    .join(" ")
  const targetText = [data?.uml?.targetRole, data?.uml?.targetMultiplicity]
    .filter(Boolean)
    .join(" ")

  return (
    <>
      {visual ? (
        <defs>
          {visual.markerStart && (
            <UmlShapeMarker
              id={`${markerId}-start`}
              shape={visual.markerStart}
              color={stroke}
            />
          )}
          {visual.markerEnd && (
            <UmlShapeMarker id={`${markerId}-end`} shape={visual.markerEnd} color={stroke} />
          )}
        </defs>
      ) : null}

      <BaseEdge
        id={id}
        path={path}
        markerStart={visual?.markerStart ? `url(#${markerId}-start)` : undefined}
        markerEnd={
          visual
            ? visual.markerEnd
              ? `url(#${markerId}-end)`
              : undefined
            : definition.markerEnd
        }
        interactionWidth={22}
        style={{
          stroke: selected ? "#4338ca" : stroke,
          strokeWidth: selected ? definition.strokeWidth + 1 : definition.strokeWidth,
          strokeDasharray: dashArray,
          animation: data?.animated ? "dl-dash 1s linear infinite" : undefined,
        }}
      />

      {data?.label || isUml ? (
        <EdgeLabelRenderer>
          {data?.label ? (
            <div
              className="pointer-events-none absolute rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700 shadow-sm"
              style={{
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                backgroundColor: definition.labelBackground,
              }}
            >
              {displayLabel}
            </div>
          ) : null}
          {sourceText ? (
            <div
              className="pointer-events-none absolute whitespace-nowrap rounded bg-white/90 px-1 font-mono text-[10px] text-slate-600"
              style={{
                transform: `translate(-50%, -50%) translate(${sourceX + sourceOffset.dx}px, ${sourceY + sourceOffset.dy}px)`,
              }}
            >
              {sourceText}
            </div>
          ) : null}
          {targetText ? (
            <div
              className="pointer-events-none absolute whitespace-nowrap rounded bg-white/90 px-1 font-mono text-[10px] text-slate-600"
              style={{
                transform: `translate(-50%, -50%) translate(${targetX + targetOffset.dx}px, ${targetY + targetOffset.dy}px)`,
              }}
            >
              {targetText}
            </div>
          ) : null}
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
