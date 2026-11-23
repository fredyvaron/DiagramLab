import type { DiagramEngineType } from "@/features/diagram/types"

/** Public identity used by API calls. It never contains a password or secret. */
export interface Credentials {
  email: string
}

/** Transient login payload. It is only sent in a request body, never persisted. */
export interface PasswordCredentials {
  email: string
  password: string
}

/** Identity returned by the session endpoints. */
export interface AuthenticatedUser {
  email: string
  name: string
}

export interface UserResponse {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface ProjectResponse {
  id: string
  name: string
  description?: string | null
  ownerId: string
  ownerEmail: string
  createdAt: string
  updatedAt: string
}

export type BackendDiagramType = DiagramEngineType

export interface DiagramResponse {
  id: string
  name: string
  type: BackendDiagramType
  projectId: string
  projectName?: string
  content: string
  schemaVersion: number
  version: number
  createdAt: string
  updatedAt: string
}

export interface DiagramSummaryResponse {
  id: string
  name: string
  type: BackendDiagramType
  projectId: string
  schemaVersion: number
  createdAt: string
  updatedAt: string
}

export interface ProjectCreateRequest {
  name: string
  description?: string
}

export interface DiagramCreateRequest {
  name: string
  type: BackendDiagramType
  projectId: string
  content: string
  schemaVersion: number
}

export interface DiagramUpdateRequest {
  name: string
  type: BackendDiagramType
  content: string
  schemaVersion: number
  /** Optimistic concurrency guard; the backend rejects stale writes with 409. */
  expectedVersion?: number | null
}

export type ExportFormat = "JSON" | "PNG" | "SVG" | "PDF"

export interface ExportPreparationResponse {
  diagramId: string
  name: string
  type: BackendDiagramType
  schemaVersion: number
  format: ExportFormat
  content: string
  suggestedFileName: string
  preparedAt: string
}

export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: Record<string, string>
}
