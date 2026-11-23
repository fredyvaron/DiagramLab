import { Position } from "@xyflow/react"

import type { UmlMarkerShape } from "@/features/diagram/uml/relations"
import type { ErdCardinality } from "@/features/diagram/database/types"

const MARKER_PROPS = {
  viewBox: "0 0 20 20",
  refX: 18,
  refY: 10,
  markerWidth: 12,
  markerHeight: 12,
  markerUnits: "userSpaceOnUse" as const,
  orient: "auto-start-reverse" as const,
}

function markerPath(shape: UmlMarkerShape, color: string) {
  switch (shape) {
    case "arrow":
      return <path d="M 2 3 L 18 10 L 2 17 z" fill={color} />
    case "triangle":
      return <path d="M 2 3 L 18 10 L 2 17 z" fill="#ffffff" stroke={color} strokeWidth={1.5} />
    case "diamond-empty":
      return (
        <path
          d="M 2 10 L 10 3 L 18 10 L 10 17 z"
          fill="#ffffff"
          stroke={color}
          strokeWidth={1.5}
        />
      )
    case "diamond-filled":
      return <path d="M 2 10 L 10 3 L 18 10 L 10 17 z" fill={color} />
    case "none":
    default:
      return null
  }
}

export function UmlShapeMarker({
  id,
  shape,
  color,
}: {
  id: string
  shape: UmlMarkerShape
  color: string
}) {
  return (
    <marker id={id} {...MARKER_PROPS}>
      {markerPath(shape, color)}
    </marker>
  )
}

export interface CrowFootMarkerProps {
  id: string
  cardinality: ErdCardinality
  optional: boolean
  color: string
}

export function CrowFootMarker({ id, cardinality, optional, color }: CrowFootMarkerProps) {
  const many = cardinality === "MANY_TO_MANY" || cardinality.endsWith("_TO_MANY")
  return (
    <marker id={id} {...MARKER_PROPS}>
      {many ? (
        <>
          <path d="M 10 10 L 18 10" stroke={color} strokeWidth={1.5} />
          <path d="M 10 3 L 18 10" stroke={color} strokeWidth={1.5} />
          <path d="M 10 17 L 18 10" stroke={color} strokeWidth={1.5} />
        </>
      ) : (
        <path d="M 11 4 L 11 16" stroke={color} strokeWidth={1.8} />
      )}
      {optional && <circle cx={4} cy={10} r={2.6} fill="#ffffff" stroke={color} strokeWidth={1.4} />}
    </marker>
  )
}

export function endpointLabelOffset(
  position: Position,
  distance = 28,
): { dx: number; dy: number } {
  switch (position) {
    case Position.Left:
      return { dx: -distance, dy: -12 }
    case Position.Right:
      return { dx: distance, dy: -12 }
    case Position.Top:
      return { dx: 10, dy: -distance }
    case Position.Bottom:
    default:
      return { dx: 10, dy: distance }
  }
}
