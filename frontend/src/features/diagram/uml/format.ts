import type { CloudNodeSize, DiagramNodeData } from "@/features/diagram/types"

import type {
  UmlAttribute,
  UmlClassModel,
  UmlElementKind,
  UmlEnumConstant,
  UmlMethod,
  UmlParameter,
  UmlVisibility,
} from "@/features/diagram/uml/types"

export function createUmlId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

const VISIBILITIES: UmlVisibility[] = ["+", "-", "#", "~"]

export function isUmlVisibility(value: string): value is UmlVisibility {
  return VISIBILITIES.includes(value as UmlVisibility)
}

export function createUmlAttribute(
  overrides: Partial<UmlAttribute> = {},
): UmlAttribute {
  return {
    id: createUmlId("uml-attr"),
    visibility: "+",
    name: "newAttribute",
    type: "String",
    defaultValue: "",
    isStatic: false,
    isReadOnly: false,
    ...overrides,
  }
}

export function createUmlParameter(
  overrides: Partial<UmlParameter> = {},
): UmlParameter {
  return {
    id: createUmlId("uml-param"),
    name: "arg",
    type: "String",
    defaultValue: "",
    ...overrides,
  }
}

export function createUmlMethod(overrides: Partial<UmlMethod> = {}): UmlMethod {
  return {
    id: createUmlId("uml-method"),
    visibility: "+",
    name: "newOperation",
    parameters: [],
    returnType: "void",
    isStatic: false,
    isAbstract: false,
    ...overrides,
  }
}

export function createUmlConstant(
  overrides: Partial<UmlEnumConstant> = {},
): UmlEnumConstant {
  return {
    id: createUmlId("uml-const"),
    name: "NEW_VALUE",
    ...overrides,
  }
}

export function createUmlClassModel(
  kind: UmlElementKind,
  overrides: Partial<UmlClassModel> = {},
): UmlClassModel {
  const stereotype =
    overrides.stereotype ??
    (kind === "interface" ? "interface" : kind === "enum" || kind === "enumeration" ? "enumeration" : undefined)

  return {
    kind,
    attributes: [],
    methods: [],
    constants: [],
    containedTypes: [],
    compartments: { name: true, attributes: true, methods: true },
    collapsed: false,
    autoSize: true,
    color: undefined,
    headerColor: undefined,
    ...overrides,
    stereotype,
  }
}

function parseVisibility(text: string): { visibility: UmlVisibility; body: string } {
  const trimmed = text.trim()
  const first = trimmed.slice(0, 1)
  if (isUmlVisibility(first)) {
    return { visibility: first, body: trimmed.slice(1).trim() }
  }
  return { visibility: "+", body: trimmed }
}

function parseAttribute(text: string): UmlAttribute {
  const { visibility, body } = parseVisibility(text)
  const withoutStatic = body.replace(/\$$/, "")
  const [leftRaw, rightRaw] = withoutStatic.split(/:(.*)/s)
  const [nameRaw, defaultRaw] = (leftRaw ?? "").split(/=(.*)/s)
  const name = (nameRaw ?? "").trim() || "attribute"
  return createUmlAttribute({
    visibility,
    name,
    type: (rightRaw ?? "String").trim() || "String",
    defaultValue: (defaultRaw ?? "").trim(),
    isStatic: body !== withoutStatic,
    isReadOnly: /\{readOnly\}/i.test(withoutStatic),
  })
}

function parseMethod(text: string): UmlMethod {
  const { visibility, body } = parseVisibility(text)
  const withoutStatic = body.replace(/\$$/, "")
  const match = withoutStatic.match(/^([^(]+)\((.*)\)(?:\s*:\s*(.*))?$/)
  const name = (match?.[1] ?? withoutStatic).trim() || "operation"
  const parameters = (match?.[2] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [paramName, paramType] = item.split(/:(.*)/s)
      return createUmlParameter({
        name: (paramName ?? "arg").trim(),
        type: (paramType ?? "String").trim() || "String",
      })
    })
  const returnType = (match?.[3] ?? "void").replace(/\{.*\}/, "").trim() || "void"
  return createUmlMethod({
    visibility,
    name,
    parameters,
    returnType,
    isStatic: body !== withoutStatic,
    isAbstract: /\{abstract\}/i.test(withoutStatic) || /abstract/i.test(returnType),
  })
}

export function getUmlModel(
  data: DiagramNodeData,
  fallbackKind: UmlElementKind = "class",
): UmlClassModel {
  if (data.uml) return data.uml

  const kind: UmlElementKind =
    fallbackKind === "enumeration" ? "enumeration" : fallbackKind
  const legacyAttributes = (data.attributes ?? []).map((member) => member.text)
  const legacyMethods = (data.methods ?? []).map((member) => member.text)
  const isEnum = kind === "enum" || kind === "enumeration"

  return createUmlClassModel(kind, {
    stereotype: data.stereotype,
    attributes: isEnum ? [] : legacyAttributes.map(parseAttribute),
    methods: isEnum ? [] : legacyMethods.map(parseMethod),
    constants: isEnum
      ? legacyAttributes.map((text) => createUmlConstant({ name: text.trim() }))
      : [],
  })
}

export function formatUmlAttribute(attribute: UmlAttribute): string {
  const name = `${attribute.name}${attribute.isStatic ? "$" : ""}`
  const defaultValue = attribute.defaultValue ? ` = ${attribute.defaultValue}` : ""
  const readOnly = attribute.isReadOnly ? " {readOnly}" : ""
  return `${attribute.visibility} ${name}${defaultValue}${readOnly}: ${attribute.type || "String"}`
}

export function formatUmlMethod(method: UmlMethod): string {
  const name = `${method.name}${method.isStatic ? "$" : ""}`
  const parameters = method.parameters
    .map((parameter) => {
      const value = parameter.defaultValue ? ` = ${parameter.defaultValue}` : ""
      return `${parameter.name}: ${parameter.type || "String"}${value}`
    })
    .join(", ")
  const returnType = method.returnType ? `: ${method.returnType}` : ""
  const modifier = method.isAbstract ? " {abstract}" : ""
  return `${method.visibility} ${name}(${parameters})${returnType}${modifier}`
}

export function formatUmlConstant(constant: UmlEnumConstant): string {
  return `${constant.name}${constant.value ? ` = ${constant.value}` : ""}`
}

export function getUmlLines(model: UmlClassModel): string[] {
  if (model.kind === "enum" || model.kind === "enumeration") {
    return model.constants.map(formatUmlConstant)
  }
  return [
    ...model.attributes.map(formatUmlAttribute),
    ...model.methods.map(formatUmlMethod),
  ]
}

export function estimateUmlSize(
  model: UmlClassModel,
  label: string,
): CloudNodeSize {
  const lines = getUmlLines(model)
  const longest = Math.max(label.length, ...lines.map((line) => line.length), 16)
  const width = Math.min(520, Math.max(220, longest * 7.1 + 56))
  const visibleSections =
    (model.compartments.name ? 1 : 0) +
    (model.compartments.attributes ? 1 : 0) +
    (model.compartments.methods ? 1 : 0)
  const rowCount = model.collapsed
    ? 0
    : model.kind === "enum" || model.kind === "enumeration"
      ? model.constants.length
      : model.attributes.length + model.methods.length
  const height = Math.max(96, 62 + visibleSections * 22 + rowCount * 19)
  return { width: Math.round(width), height: Math.round(height) }
}
