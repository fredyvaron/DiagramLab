export type UmlVisibility = "+" | "-" | "#" | "~"

export type UmlElementKind =
  | "class"
  | "interface"
  | "abstractClass"
  | "enum"
  | "enumeration"
  | "package"

export interface UmlParameter {
  id: string
  name: string
  type: string
  defaultValue?: string
}

export interface UmlAttribute {
  id: string
  visibility: UmlVisibility
  name: string
  type: string
  defaultValue?: string
  isStatic: boolean
  isReadOnly: boolean
  description?: string
}

export interface UmlMethod {
  id: string
  visibility: UmlVisibility
  name: string
  parameters: UmlParameter[]
  returnType: string
  isStatic: boolean
  isAbstract: boolean
  description?: string
}

export interface UmlEnumConstant {
  id: string
  name: string
  value?: string
}

export interface UmlCompartments {
  name: boolean
  attributes: boolean
  methods: boolean
}

export interface UmlClassModel {
  kind: UmlElementKind
  stereotype?: string
  attributes: UmlAttribute[]
  methods: UmlMethod[]
  constants: UmlEnumConstant[]
  containedTypes: string[]
  compartments: UmlCompartments
  collapsed: boolean
  autoSize: boolean
  color?: string
  headerColor?: string
}

export type UmlRelationKind =
  | "association"
  | "aggregation"
  | "composition"
  | "inheritance"
  | "implementation"
  | "dependency"

export type UmlDirection = "forward" | "backward" | "both" | "none"
export type UmlAggregateEnd = "source" | "target"

export interface UmlRelationModel {
  sourceMultiplicity: string
  targetMultiplicity: string
  sourceRole: string
  targetRole: string
  name: string
  direction: UmlDirection
  aggregateEnd: UmlAggregateEnd
  lineStyle: "solid" | "dashed" | "dotted"
  color?: string
}
