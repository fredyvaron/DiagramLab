import type { ConnectionDraft, DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"
import { isErdRelationKind } from "@/features/diagram/database/catalog"
import type { ErdColumn, ErdNodeModel } from "@/features/diagram/database/types"

function getModel(node: DiagramNode | undefined): ErdNodeModel | undefined {
  return node?.data.erd
}

function getColumn(model: ErdNodeModel | undefined, columnId: string): ErdColumn | undefined {
  return model?.columns.find((column) => column.id === columnId)
}

export function validateErdConnection(
  connection: ConnectionDraft,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  relation: string,
): string | null {
  const source = nodes.find((node) => node.id === connection.source)
  const target = nodes.find((node) => node.id === connection.target)
  if (!source || !target) return "La conexión hace referencia a una tabla inexistente."
  if (source.id === target.id) return "Una tabla no puede relacionarse consigo misma en este editor."
  if (!isErdRelationKind(relation)) return "Relación ERD no válida."

  const duplicate = edges.some(
    (edge) => edge.source === connection.source && edge.target === connection.target,
  )
  if (duplicate) return "Ya existe una relación entre esas tablas."

  const sourceModel = getModel(source)
  const targetModel = getModel(target)
  if (!sourceModel || !targetModel) return "Ambos extremos deben ser elementos ERD."

  if ((sourceModel.kind === "erdIndex" || sourceModel.kind === "erdTrigger") ||
      (targetModel.kind === "erdIndex" || targetModel.kind === "erdTrigger")) {
    return "Índices y disparadores no pueden ser extremos de una relación."
  }
  return null
}

export function validateErdDiagram(snapshot: DiagramSnapshot): string[] {
  const errors: string[] = []
  const nodeIds = new Set<string>()
  const nodeMap = new Map(snapshot.nodes.map((node) => [node.id, node]))
  const referencedForeignKeys = new Set<string>()

  for (const node of snapshot.nodes) {
    if (nodeIds.has(node.id)) errors.push(`ID de nodo duplicado: ${node.id}`)
    nodeIds.add(node.id)

    const model = getModel(node)
    if (!model) {
      errors.push(`El nodo ${node.id} no tiene modelo ERD.`)
      continue
    }
    if (!model.name.trim()) errors.push(`El nodo ${node.id} necesita un nombre.`)
    if (!node.data.label.trim()) errors.push(`El nodo ${node.id} necesita etiqueta.`)

    const names = new Set<string>()
    for (const column of model.columns) {
      if (!column.name.trim()) errors.push(`${model.name}: una columna necesita nombre.`)
      if (!column.dataType.trim()) errors.push(`${model.name}: ${column.name} necesita tipo de dato.`)
      if (names.has(column.name)) errors.push(`${model.name}: columna duplicada ${column.name}.`)
      names.add(column.name)
      if (column.primaryKey && column.nullable) {
        errors.push(`${model.name}: la clave primaria ${column.name} no puede ser NULL.`)
      }
      if (column.scale !== undefined && column.precision !== undefined && column.scale > column.precision) {
        errors.push(`${model.name}: escala mayor que precisión en ${column.name}.`)
      }
      if (column.length !== undefined && column.length < 1) {
        errors.push(`${model.name}: longitud inválida en ${column.name}.`)
      }
    }

    for (const index of model.indexes) {
      if (!index.name.trim()) errors.push(`${model.name}: un índice necesita nombre.`)
      for (const columnId of index.columns) {
        if (!getColumn(model, columnId)) {
          errors.push(`${model.name}: el índice ${index.name} referencia una columna inexistente.`)
        }
      }
    }

    for (const constraint of model.constraints) {
      if (!constraint.name.trim()) errors.push(`${model.name}: una restricción necesita nombre.`)
      for (const columnId of constraint.columns) {
        if (!getColumn(model, columnId)) {
          errors.push(`${model.name}: la restricción ${constraint.name} referencia una columna inexistente.`)
        }
      }
    }
  }

  for (const edge of snapshot.edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      errors.push(`La conexión ${edge.id} referencia nodos inexistentes.`)
    }
    if (!edge.data?.relation || !isErdRelationKind(edge.data.relation)) {
      errors.push(`La conexión ${edge.id} usa una relación ERD no válida.`)
      continue
    }

    const sourceModel = getModel(nodeMap.get(edge.source))
    const targetModel = getModel(nodeMap.get(edge.target))
    const relation = edge.data.erd
    if (!relation) {
      errors.push(`La conexión ${edge.id} no tiene configuración ERD.`)
      continue
    }

    const sourceColumn = getColumn(sourceModel, relation.sourceColumnId)
    const targetColumn = getColumn(targetModel, relation.targetColumnId)
    if (!sourceColumn || !targetColumn) {
      errors.push(`La conexión ${edge.id} necesita columnas de origen y destino válidas.`)
      continue
    }
    if (!targetColumn.foreignKey) {
      errors.push(`${targetModel?.name}.${targetColumn.name} debería marcarse como FK.`)
    }
    if (relation.foreignKey) referencedForeignKeys.add(targetColumn.id)

    const sourceIsKey = sourceColumn.primaryKey || sourceColumn.unique
    if (!sourceIsKey) {
      errors.push(
        `La conexión ${edge.id} usa ${sourceModel?.name}.${sourceColumn.name} como origen, pero no es PK ni UNIQUE.`,
      )
    }
  }

  for (const node of snapshot.nodes) {
    const model = getModel(node)
    if (!model) continue
    for (const column of model.columns) {
      if (column.foreignKey && !referencedForeignKeys.has(column.id)) {
        errors.push(`${model.name}.${column.name} está marcada como FK sin una relación que la justifique.`)
      }
    }
  }

  return errors
}
