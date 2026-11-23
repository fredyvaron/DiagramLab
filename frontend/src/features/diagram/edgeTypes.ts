import type { EdgeTypes } from "@xyflow/react"

import { ErdRelationEdge } from "@/components/diagram/edges/ErdRelationEdge"
import { RelationEdge } from "@/components/diagram/edges/RelationEdge"

export const diagramEdgeTypes = {
  relation: RelationEdge,
  erdRelation: ErdRelationEdge,
} as unknown as EdgeTypes
