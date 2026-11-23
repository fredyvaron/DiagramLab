import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react"

import {
  CrowFootMarker,
  endpointLabelOffset,
} from "@/components/diagram/edges/DynamicMarker"
import { getErdRelationDefinition } from "@/features/diagram/database/catalog"
import type { ErdRelationKind } from "@/features/diagram/database/types"
import type { DiagramEdge } from "@/features/diagram/types"

const CARDINALITY_LABEL: Record<string, string> = {
  ONE_TO_ONE: "1",
  ONE_TO_MANY: "1..*",
  MANY_TO_ONE: "*..1",
  MANY_TO_MANY: "*..*",
}

export function ErdRelationEdge({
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
  const relation = data?.relation ?? "oneToMany"
  const definition = getErdRelationDefinition(String(relation) as ErdRelationKind)
  const model = data?.erd
  const identifying = model?.identifying ?? definition.identifying
  const stroke = selected ? "#4338ca" : data?.color ?? definition.stroke
  const markerId = `dl-erd-${id.replace(/[^a-zA-Z0-9_-]/g, "-")}`
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  })
  const sourceOffset = endpointLabelOffset(sourcePosition, 34)
  const targetOffset = endpointLabelOffset(targetPosition, 34)
  const sourceCardinality = model?.source.cardinality ?? definition.cardinality
  const targetCardinality = model?.target.cardinality ?? definition.cardinality

  return (
    <>
      <defs>
        <CrowFootMarker
          id={`${markerId}-start`}
          cardinality={sourceCardinality}
          optional={model?.source.optional ?? false}
          color={stroke}
        />
        <CrowFootMarker
          id={`${markerId}-end`}
          cardinality={targetCardinality}
          optional={model?.target.optional ?? false}
          color={stroke}
        />
      </defs>

      <BaseEdge
        id={id}
        path={path}
        markerStart={`url(#${markerId}-start)`}
        markerEnd={`url(#${markerId}-end)`}
        interactionWidth={22}
        style={{
          stroke,
          strokeWidth: selected ? definition.strokeWidth + 1 : definition.strokeWidth,
          strokeDasharray: identifying ? undefined : definition.dashArray ?? "7 5",
        }}
      />

      <EdgeLabelRenderer>
        {data?.label ? (
          <div
            className="pointer-events-none absolute rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700 shadow-sm"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              backgroundColor: definition.labelBackground,
            }}
          >
            {data.label}
          </div>
        ) : null}
        <div
          className="pointer-events-none absolute whitespace-nowrap rounded bg-white/90 px-1 font-mono text-[10px] text-slate-600"
          style={{
            transform: `translate(-50%, -50%) translate(${sourceX + sourceOffset.dx}px, ${sourceY + sourceOffset.dy}px)`,
          }}
        >
          {CARDINALITY_LABEL[sourceCardinality]}
        </div>
        <div
          className="pointer-events-none absolute whitespace-nowrap rounded bg-white/90 px-1 font-mono text-[10px] text-slate-600"
          style={{
            transform: `translate(-50%, -50%) translate(${targetX + targetOffset.dx}px, ${targetY + targetOffset.dy}px)`,
          }}
        >
          {CARDINALITY_LABEL[targetCardinality]}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}
