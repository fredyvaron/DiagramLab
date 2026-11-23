import type { ConnectionDraft, DiagramEdge, DiagramNode, DiagramSnapshot } from "@/features/diagram/types"
import { formatUmlMethod, getUmlModel, isUmlVisibility } from "@/features/diagram/uml/format"
import { isUmlRelationKind } from "@/features/diagram/uml/relations"
import type { UmlElementKind } from "@/features/diagram/uml/types"

const MULTIPLICITY = /^(\d+|\*|n|[a-zA-Z])(\.\.(\d+|\*|n|[a-zA-Z]))?$/

export function isValidMultiplicity(value: string): boolean {
  return MULTIPLICITY.test(value.trim())
}

function nodeKind(node: DiagramNode): UmlElementKind {
  return (node.type as UmlElementKind) ?? "class"
}

export function validateUmlConnection(
  connection: ConnectionDraft,
  nodes: DiagramNode[],
  relation: string,
): string | null {
  const source = nodes.find((node) => node.id === connection.source)
  const target = nodes.find((node) => node.id === connection.target)
  if (!source || !target) return "La conexión hace referencia a un nodo inexistente."

  if ((source.type === "enum" || source.type === "enumeration") && (target.type === "enum" || target.type === "enumeration")) {
    return "Las enumeraciones no se relacionan entre sí."
  }
  if ((relation === "inheritance" || relation === "implementation") && (target.type === "enumeration" || target.type === "package")) {
    return "El destino de herencia o implementación debe ser una clase o interfaz."
  }
  if ((relation === "composition" || relation === "aggregation") && target.type === "package") {
    return "Un paquete no puede ser el extremo propietario de una agregación."
  }
  return null
}

export function validateUmlDiagram(snapshot: DiagramSnapshot): string[] {
  const errors: string[] = []
  const nodeIds = new Set<string>()
  const edgeIds = new Set<string>()

  for (const node of snapshot.nodes) {
    if (nodeIds.has(node.id)) errors.push(`ID de nodo duplicado: ${node.id}`)
    nodeIds.add(node.id)

    const model = getUmlModel(node.data, nodeKind(node))
    if (!node.data.label.trim()) errors.push(`El nodo ${node.id} necesita un nombre.`)

    const attributeNames = new Set<string>()
    for (const attribute of model.attributes) {
      if (!attribute.name.trim()) errors.push(`${node.id}: un atributo necesita nombre.`)
      if (!attribute.type.trim()) errors.push(`${node.id}: ${attribute.name} necesita tipo de dato.`)
      if (!isUmlVisibility(attribute.visibility)) {
        errors.push(`${node.id}: visibilidad inválida en ${attribute.name}.`)
      }
      if (attributeNames.has(attribute.name)) {
        errors.push(`${node.id}: atributo duplicado ${attribute.name}.`)
      }
      attributeNames.add(attribute.name)
    }

    const signatures = new Set<string>()
    for (const method of model.methods) {
      if (!method.name.trim()) errors.push(`${node.id}: una operación necesita nombre.`)
      if (!isUmlVisibility(method.visibility)) {
        errors.push(`${node.id}: visibilidad inválida en ${method.name}.`)
      }
      for (const parameter of method.parameters) {
        if (!parameter.name.trim() || !parameter.type.trim()) {
          errors.push(`${node.id}: parámetro incompleto en ${method.name}.`)
        }
      }
      const signature = formatUmlMethod(method)
      if (signatures.has(signature)) errors.push(`${node.id}: operación duplicada ${method.name}.`)
      signatures.add(signature)
    }

    if (model.kind === "enum" || model.kind === "enumeration") {
      const constants = new Set<string>()
      for (const constant of model.constants) {
        if (!constant.name.trim()) errors.push(`${node.id}: una constante enum necesita nombre.`)
        if (constants.has(constant.name)) errors.push(`${node.id}: constante duplicada ${constant.name}.`)
        constants.add(constant.name)
      }
    }
  }

  for (const edge of snapshot.edges) {
    if (edgeIds.has(edge.id)) errors.push(`ID de conexión duplicado: ${edge.id}`)
    edgeIds.add(edge.id)
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      errors.push(`La conexión ${edge.id} referencia nodos inexistentes.`)
    }
    if (!edge.data?.relation || !isUmlRelationKind(edge.data.relation)) {
      errors.push(`La conexión ${edge.id} usa una relación UML no válida.`)
      continue
    }
    const model = edge.data.uml
    if (model) {
      if (!isValidMultiplicity(model.sourceMultiplicity)) {
        errors.push(`La conexión ${edge.id} tiene una multiplicidad de origen inválida.`)
      }
      if (!isValidMultiplicity(model.targetMultiplicity)) {
        errors.push(`La conexión ${edge.id} tiene una multiplicidad de destino inválida.`)
      }
    }
  }

  return errors
}

export function validateUmlEdgeData(edge: DiagramEdge): string[] {
  const model = edge.data?.uml
  if (!model) return []
  const errors: string[] = []
  if (!isValidMultiplicity(model.sourceMultiplicity)) errors.push("Multiplicidad de origen inválida.")
  if (!isValidMultiplicity(model.targetMultiplicity)) errors.push("Multiplicidad de destino inválida.")
  return errors
}
