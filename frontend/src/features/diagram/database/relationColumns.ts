import type { DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"

import { createErdColumn } from "@/features/diagram/database/model"
import type { ErdColumn, ErdNodeModel } from "@/features/diagram/database/types"

export interface ResolvedErdColumns {
  sourceColumnId: string
  targetColumnId: string
  /** Nueva columna PK que debe añadirse al modelo origen. */
  sourceColumn?: ErdColumn
  /** Nueva columna FK que debe añadirse al modelo destino. */
  targetColumn?: ErdColumn
}

function uniqueColumnName(model: ErdNodeModel | undefined, base: string): string {
  const used = new Set((model?.columns ?? []).map((column) => column.name.toLowerCase()))
  if (!used.has(base.toLowerCase())) return base
  let suffix = 2
  while (used.has(`${base}_${suffix}`.toLowerCase())) suffix += 1
  return `${base}_${suffix}`
}

function suggestedFkName(sourceModel: ErdNodeModel | undefined): string {
  const sourceName = sourceModel?.name.trim() || "source"
  const singular = sourceName.toLowerCase().replace(/_s$/, "").replace(/s$/, "")
  return `${singular || "source"}_id`
}

/**
 * Resuelve las columnas de una relación ERD. Prefiere claves existentes y, cuando
 * no hay columns válidas, propone columnas nuevas para que la relación sea guardable.
 */
export function resolveErdRelationColumns(
  sourceModel: ErdNodeModel | undefined,
  targetModel: ErdNodeModel | undefined,
): ResolvedErdColumns {
  let sourceColumn = sourceModel?.columns.find((column) => column.primaryKey || column.unique)
  let targetColumn = targetModel?.columns.find((column) => column.foreignKey)
  let newSourceColumn: ErdColumn | undefined
  let newTargetColumn: ErdColumn | undefined

  if (!sourceColumn && sourceModel) {
    newSourceColumn = createErdColumn({
      name: uniqueColumnName(sourceModel, "id"),
      dataType: "BIGINT",
      primaryKey: true,
      nullable: false,
      unique: true,
      autoIncrement: true,
    })
    sourceColumn = newSourceColumn
  }

  if (!targetColumn && targetModel) {
    newTargetColumn = createErdColumn({
      name: uniqueColumnName(targetModel, suggestedFkName(sourceModel)),
      dataType: sourceColumn?.dataType ?? "BIGINT",
      foreignKey: true,
      nullable: true,
    })
    targetColumn = newTargetColumn
  }

  return {
    sourceColumnId: sourceColumn?.id ?? "",
    targetColumnId: targetColumn?.id ?? "",
    ...(newSourceColumn ? { sourceColumn: newSourceColumn } : {}),
    ...(newTargetColumn ? { targetColumn: newTargetColumn } : {}),
  }
}

function withErdColumns(node: DiagramNode, columns: ErdColumn[]): DiagramNode {
  const erd = node.data.erd
  if (!erd) return node
  return { ...node, data: { ...node.data, erd: { ...erd, columns } } }
}

/** Añade una columna propuesta al nodo ERD indicado, si todavía no está en él. */
export function appendErdColumn(
  nodes: DiagramNode[],
  nodeId: string,
  column: ErdColumn | undefined,
): DiagramNode[] {
  if (!column) return nodes
  return nodes.map((node) => {
    if (node.id !== nodeId || !node.data.erd) return node
    if (node.data.erd.columns.some((existing) => existing.id === column.id)) return node
    return withErdColumns(node, [...node.data.erd.columns, column])
  })
}

/**
 * Repara relaciones ERD incompletas (columna vacía o eliminada) antes de guardar
 * o al restaurar un documento. No altera relaciones ya válidas.
 */
export function repairErdRelations(snapshot: DiagramSnapshot): {
  snapshot: DiagramSnapshot
  repaired: number
} {
  const nodes = [...snapshot.nodes]
  const nodeMap = new Map(nodes.map((node, index) => [node.id, index]))
  let repaired = 0

  const edges = snapshot.edges.map((edge): DiagramEdge => {
    if (edge.type !== "erdRelation" || !edge.data?.erd) return edge

    const sourceIndex = nodeMap.get(edge.source)
    const targetIndex = nodeMap.get(edge.target)
    const sourceModel = sourceIndex === undefined ? undefined : nodes[sourceIndex].data.erd
    const targetModel = targetIndex === undefined ? undefined : nodes[targetIndex].data.erd
    const relation = edge.data.erd

    const sourceValid = Boolean(sourceModel?.columns.some((column) => column.id === relation.sourceColumnId))
    const targetValid = Boolean(
      targetModel?.columns.some((column) => column.id === relation.targetColumnId && column.foreignKey),
    )
    if (sourceValid && targetValid) return edge

    const resolved = resolveErdRelationColumns(sourceModel, targetModel)
    if (!resolved.sourceColumnId || !resolved.targetColumnId) return edge

    if (resolved.sourceColumn && sourceIndex !== undefined && sourceModel) {
      nodes[sourceIndex] = withErdColumns(nodes[sourceIndex], [
        ...sourceModel.columns,
        resolved.sourceColumn,
      ])
    }

    if (resolved.targetColumn && targetIndex !== undefined) {
      const currentTargetModel = nodes[targetIndex].data.erd
      if (currentTargetModel) {
        nodes[targetIndex] = withErdColumns(nodes[targetIndex], [
          ...currentTargetModel.columns,
          resolved.targetColumn,
        ])
      }
    }

    repaired += 1
    return {
      ...edge,
      data: {
        ...edge.data,
        erd: {
          ...relation,
          sourceColumnId: resolved.sourceColumnId,
          targetColumnId: resolved.targetColumnId,
          foreignKey: true,
        },
      },
    }
  })

  return { snapshot: repaired > 0 ? { ...snapshot, nodes, edges } : snapshot, repaired }
}
