import type {
  ConnectionDraft,
  DiagramEdge,
  DiagramNode,
  DiagramNodeData,
  DiagramSnapshot,
  XYPosition,
} from "@/features/diagram/types"
import {
  createUmlAttribute,
  createUmlClassModel,
  createUmlConstant,
  createUmlId,
  createUmlMethod,
  createUmlParameter,
  estimateUmlSize,
} from "@/features/diagram/uml/format"
import {
  createUmlRelationModel,
  getUmlRelationDefinition,
} from "@/features/diagram/uml/relations"
import type { UmlElementKind, UmlRelationKind } from "@/features/diagram/uml/types"

export interface CreateUmlNodeOptions {
  id?: string
  label?: string
  model?: ReturnType<typeof createUmlClassModel>
  position?: XYPosition
}

export function createUmlNode(
  kind: UmlElementKind,
  x: number,
  y: number,
  options: CreateUmlNodeOptions = {},
): DiagramNode {
  const label = options.label ?? defaultLabel(kind)
  const model =
    options.model ??
    createUmlClassModel(kind, {
      methods:
        kind === "interface"
          ? [createUmlMethod({ name: "execute", isAbstract: true, returnType: "void" })]
          : [],
    })
  const size = estimateUmlSize(model, label)

  const data: DiagramNodeData = {
    label,
    description: `Diagrama UML: ${label}`,
    stereotype: model.stereotype,
    attributes: [],
    methods: [],
    uml: model,
    size,
  }

  return {
    id: options.id ?? createUmlId(`uml-${kind}`),
    type: kind,
    position: { x, y },
    data,
    style: { width: size.width, height: size.height },
  }
}

function defaultLabel(kind: UmlElementKind): string {
  const labels: Record<UmlElementKind, string> = {
    class: "ClassName",
    interface: "InterfaceName",
    abstractClass: "AbstractName",
    enum: "EnumName",
    enumeration: "EnumName",
    package: "PackageName",
  }
  return labels[kind]
}

export interface CreateUmlEdgeOptions {
  id?: string
  sourceMultiplicity?: string
  targetMultiplicity?: string
  sourceRole?: string
  targetRole?: string
  name?: string
  direction?: "forward" | "backward" | "both" | "none"
  aggregateEnd?: "source" | "target"
}

export function createUmlEdge(
  connection: ConnectionDraft,
  relation: UmlRelationKind,
  options: CreateUmlEdgeOptions = {},
): DiagramEdge {
  const definition = getUmlRelationDefinition(relation)
  return {
    id: options.id ?? createUmlId("uml-edge"),
    type: "relation",
    source: connection.source,
    target: connection.target,
    sourceHandle: connection.sourceHandle ?? undefined,
    targetHandle: connection.targetHandle ?? undefined,
    data: {
      relation,
      label: options.name ?? "",
      animated: false,
      lineStyle: relation === "implementation" || relation === "dependency" ? "dashed" : "solid",
      color: definition.stroke,
      uml: createUmlRelationModel({
        sourceMultiplicity: options.sourceMultiplicity ?? "1",
        targetMultiplicity: options.targetMultiplicity ?? "1",
        sourceRole: options.sourceRole ?? "",
        targetRole: options.targetRole ?? "",
        name: options.name ?? "",
        direction: options.direction ?? (relation === "association" ? "none" : "forward"),
        aggregateEnd: options.aggregateEnd ?? "target",
      }),
    },
  }
}

export function createUmlSeed(): DiagramSnapshot {
  const order = createUmlNode("class", 430, 70, {
    id: "uml-order",
    label: "Order",
    model: createUmlClassModel("class", {
      attributes: [
        createUmlAttribute({ visibility: "-", name: "id", type: "Long" }),
        createUmlAttribute({ visibility: "-", name: "total", type: "BigDecimal" }),
        createUmlAttribute({ visibility: "+", name: "createdAt", type: "LocalDateTime", isReadOnly: true }),
      ],
      methods: [
        createUmlMethod({
          name: "calculateTotal",
          returnType: "BigDecimal",
          parameters: [createUmlParameter({ name: "items", type: "List<Item>" })],
        }),
      ],
    }),
  })

  const entity = createUmlNode("abstractClass", 80, 80, {
    id: "uml-entity",
    label: "Entity",
    model: createUmlClassModel("abstractClass", {
      attributes: [createUmlAttribute({ visibility: "#", name: "id", type: "UUID" })],
      methods: [createUmlMethod({ name: "save", returnType: "void", isAbstract: true })],
    }),
  })

  const item = createUmlNode("class", 80, 330, {
    id: "uml-item",
    label: "OrderItem",
    model: createUmlClassModel("class", {
      attributes: [
        createUmlAttribute({ visibility: "-", name: "quantity", type: "Integer" }),
        createUmlAttribute({ visibility: "-", name: "unitPrice", type: "BigDecimal" }),
      ],
    }),
  })

  const payable = createUmlNode("interface", 430, 360, {
    id: "uml-payable",
    label: "Payable",
    model: createUmlClassModel("interface", {
      methods: [createUmlMethod({ name: "pay", returnType: "Receipt", isAbstract: true })],
    }),
  })

  const status = createUmlNode("enumeration", 800, 90, {
    id: "uml-status",
    label: "OrderStatus",
    model: createUmlClassModel("enumeration", {
      constants: [
        createUmlConstant({ name: "PENDING" }),
        createUmlConstant({ name: "PAID" }),
        createUmlConstant({ name: "CANCELLED" }),
      ],
    }),
  })

  const sales = createUmlNode("package", 800, 360, {
    id: "uml-sales",
    label: "sales",
    model: createUmlClassModel("package", {
      containedTypes: ["Order", "OrderStatus"],
    }),
  })

  return {
    viewport: null,
    nodes: [entity, item, order, payable, status, sales],
    edges: [
      createUmlEdge({ source: "uml-order", target: "uml-entity" }, "inheritance", {
        id: "uml-edge-inheritance",
        sourceMultiplicity: "1",
        targetMultiplicity: "1",
      }),
      createUmlEdge({ source: "uml-order", target: "uml-payable" }, "implementation", {
        id: "uml-edge-implementation",
      }),
      createUmlEdge({ source: "uml-order", target: "uml-status" }, "association", {
        id: "uml-edge-association",
        sourceMultiplicity: "1",
        targetMultiplicity: "0..1",
        targetRole: "status",
        direction: "forward",
      }),
      createUmlEdge({ source: "uml-order", target: "uml-sales" }, "dependency", {
        id: "uml-edge-dependency",
      }),
      createUmlEdge({ source: "uml-order", target: "uml-item" }, "aggregation", {
        id: "uml-edge-aggregation",
        aggregateEnd: "target",
        sourceMultiplicity: "*",
        targetMultiplicity: "1",
      }),
      createUmlEdge({ source: "uml-item", target: "uml-order" }, "composition", {
        id: "uml-edge-composition",
        aggregateEnd: "target",
        sourceMultiplicity: "1",
        targetMultiplicity: "0..*",
      }),
    ],
  }
}
