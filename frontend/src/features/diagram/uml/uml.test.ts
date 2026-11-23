import { describe, expect, it } from "vitest"

import { createUmlSeed } from "@/features/diagram/uml/factories"
import {
  createUmlAttribute,
  createUmlClassModel,
  createUmlMethod,
  createUmlParameter,
  estimateUmlSize,
  formatUmlAttribute,
  formatUmlMethod,
  getUmlModel,
} from "@/features/diagram/uml/format"
import {
  createUmlRelationModel,
  getUmlRelationDefinition,
  getUmlRelationVisual,
  isUmlRelationKind,
  UML_RELATION_DEFINITIONS,
} from "@/features/diagram/uml/relations"
import type { UmlRelationKind } from "@/features/diagram/uml/types"
import { isValidMultiplicity, validateUmlDiagram } from "@/features/diagram/uml/validation"

describe("UML model", () => {
  it("formats attributes with visibility, static and read-only modifiers", () => {
    const attribute = createUmlAttribute({
      visibility: "-",
      name: "createdAt",
      type: "LocalDateTime",
      isStatic: true,
      isReadOnly: true,
    })
    expect(formatUmlAttribute(attribute)).toBe("- createdAt$ {readOnly}: LocalDateTime")
  })

  it("formats methods with ordered parameters and return type", () => {
    const method = createUmlMethod({
      visibility: "+",
      name: "crearPedido",
      parameters: [createUmlParameter({ name: "cliente", type: "Cliente" })],
      returnType: "Pedido",
    })
    expect(formatUmlMethod(method)).toBe("+ crearPedido(cliente: Cliente): Pedido")
  })

  it("migrates legacy text attributes and methods", () => {
    const model = getUmlModel({
      label: "Legacy",
      attributes: [
        { id: "a1", text: "- id: Long" },
        { id: "a2", text: "+ count: Integer" },
      ],
      methods: [{ id: "m1", text: "+ validate(): Boolean" }],
    })

    expect(model.attributes).toHaveLength(2)
    expect(model.attributes[0]).toMatchObject({ visibility: "-", name: "id", type: "Long" })
    expect(model.methods[0]).toMatchObject({ name: "validate", returnType: "Boolean" })
  })

  it("estimates a larger size when the class has more members", () => {
    const empty = estimateUmlSize(createUmlClassModel("class"), "Empty")
    const full = estimateUmlSize(
      createUmlClassModel("class", {
        attributes: Array.from({ length: 6 }, () => createUmlAttribute({ name: "attributeWithLongName" })),
        methods: Array.from({ length: 4 }, () => createUmlMethod({ name: "operationWithLongName" })),
      }),
      "LargeClass",
    )
    expect(full.height).toBeGreaterThan(empty.height)
    expect(full.width).toBeGreaterThanOrEqual(empty.width)
  })
})

describe("UML relations", () => {
  it.each<UmlRelationKind>([
    "association",
    "aggregation",
    "composition",
    "inheritance",
    "implementation",
    "dependency",
  ])("defines %s with the expected notation", (kind) => {
    expect(isUmlRelationKind(kind)).toBe(true)
    const definition = getUmlRelationDefinition(kind)
    expect(definition.engines).toContain("UML_CLASS")

    const visual = getUmlRelationVisual(kind)
    switch (kind) {
      case "association":
        expect(visual.markerEnd).toBeUndefined()
        expect(visual.dashArray).toBeUndefined()
        break
      case "aggregation":
        expect(visual.markerEnd).toBe("diamond-empty")
        break
      case "composition":
        expect(visual.markerEnd).toBe("diamond-filled")
        break
      case "inheritance":
        expect(visual.markerEnd).toBe("triangle")
        expect(visual.dashArray).toBeUndefined()
        break
      case "implementation":
        expect(visual.markerEnd).toBe("triangle")
        expect(visual.dashArray).toBe("6 4")
        break
      case "dependency":
        expect(visual.markerEnd).toBe("arrow")
        expect(visual.dashArray).toBe("5 4")
        break
    }
  })

  it("places aggregation diamonds at the configured end", () => {
    expect(getUmlRelationVisual("aggregation", createUmlRelationModel({ aggregateEnd: "source" }))).toMatchObject({
      markerStart: "diamond-empty",
    })
    expect(getUmlRelationVisual("aggregation", createUmlRelationModel({ aggregateEnd: "target" }))).toMatchObject({
      markerEnd: "diamond-empty",
    })
  })

  it("supports direction and custom line styles", () => {
    const backward = getUmlRelationVisual(
      "inheritance",
      createUmlRelationModel({ direction: "backward", lineStyle: "dotted" }),
    )
    expect(backward).toMatchObject({ markerStart: "triangle", dashArray: "2 5" })

    const both = getUmlRelationVisual(
      "dependency",
      createUmlRelationModel({ direction: "both", lineStyle: "dashed" }),
    )
    expect(both).toMatchObject({
      markerStart: "arrow",
      markerEnd: "arrow",
      dashArray: "8 6",
    })
  })

  it("exposes one edge per required relation in the seed", () => {
    const seed = createUmlSeed()
    const relations = new Set(seed.edges.map((edge) => edge.data?.relation))
    expect(UML_RELATION_DEFINITIONS).toHaveLength(6)
    expect(relations.size).toBe(6)
    expect(validateUmlDiagram(seed)).toEqual([])
  })
})

describe("UML validation", () => {
  it("accepts all documented multiplicity formats", () => {
    for (const value of ["1", "0..1", "1..*", "0..*", "*", "n", "m..n"]) {
      expect(isValidMultiplicity(value)).toBe(true)
    }
    expect(isValidMultiplicity("many")).toBe(false)
  })

  it("rejects duplicate attributes and invalid visibility", () => {
    const seed = createUmlSeed()
    const node = seed.nodes.find((item) => item.id === "uml-order")!
    node.data.uml = {
      ...node.data.uml!,
      attributes: [
        createUmlAttribute({ name: "id", type: "Long" }),
        createUmlAttribute({ name: "id", type: "Long" }),
        createUmlAttribute({ name: "bad", type: "String", visibility: "?" as "+" }),
      ],
    }
    const errors = validateUmlDiagram(seed)
    expect(errors.some((error) => error.includes("atributo duplicado id"))).toBe(true)
    expect(errors.some((error) => error.includes("visibilidad inválida"))).toBe(true)
  })
})
