import type {
  CloudCategory,
  CloudNodeType,
  CloudProvider,
} from "@/features/diagram/types"

export type CloudPropertyValue = string | number | boolean | string[]

export type CloudPropertyFieldType =
  | "text"
  | "number"
  | "select"
  | "boolean"
  | "tags"
  | "textarea"

export interface CloudPropertyField {
  key: string
  label: string
  type: CloudPropertyFieldType
  required?: boolean
  options?: string[]
  placeholder?: string
  help?: string
  min?: number
  max?: number
  default?: CloudPropertyValue
}

export interface CloudPropertySchema {
  id: string
  label: string
  fields: CloudPropertyField[]
}

export type CloudServiceCapability =
  | "compute"
  | "container"
  | "serverless"
  | "network"
  | "loadBalancer"
  | "targetGroup"
  | "healthCheck"
  | "storage"
  | "database"
  | "queue"
  | "integration"
  | "security"
  | "monitoring"
  | "boundary"
  | "managedGroup"
  | "instance"
  | "connector"

export interface CloudServiceDefinition {
  id: string
  provider: CloudProvider
  category: CloudCategory
  name: string
  description: string
  nodeType: CloudNodeType
  iconPath?: string
  propertySchemaId: string
  summaryFields: string[]
  tags: string[]
  capabilities: CloudServiceCapability[]
  defaultProperties: Record<string, CloudPropertyValue>
}

export interface CloudProviderDefinition {
  id: CloudProvider
  label: string
  shortLabel: string
  description: string
  accent: string
}

export interface CloudCategoryDefinition {
  id: CloudCategory
  label: string
  description: string
}
