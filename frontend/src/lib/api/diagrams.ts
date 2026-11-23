import { request } from "@/lib/api/client"
import type {
  Credentials,
  DiagramCreateRequest,
  DiagramResponse,
  DiagramSummaryResponse,
  DiagramUpdateRequest,
  ExportFormat,
  ExportPreparationResponse,
} from "@/lib/api/types"

export function listDiagrams(
  credentials: Credentials,
  projectId: string,
): Promise<DiagramSummaryResponse[]> {
  return request<DiagramSummaryResponse[]>(
    `/diagrams?projectId=${encodeURIComponent(projectId)}`,
    { credentials },
  )
}

export function createDiagram(
  credentials: Credentials,
  input: DiagramCreateRequest,
): Promise<DiagramResponse> {
  return request<DiagramResponse>("/diagrams", {
    method: "POST",
    credentials,
    body: input,
  })
}

export function getDiagram(credentials: Credentials, id: string): Promise<DiagramResponse> {
  return request<DiagramResponse>(`/diagrams/${encodeURIComponent(id)}`, { credentials })
}

export function updateDiagram(
  credentials: Credentials,
  id: string,
  input: DiagramUpdateRequest,
): Promise<DiagramResponse> {
  return request<DiagramResponse>(`/diagrams/${encodeURIComponent(id)}`, {
    method: "PUT",
    credentials,
    body: input,
  })
}

export function deleteDiagram(credentials: Credentials, id: string): Promise<void> {
  return request<void>(`/diagrams/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials,
  })
}

export function prepareExport(
  credentials: Credentials,
  diagramId: string,
  format: ExportFormat,
): Promise<ExportPreparationResponse> {
  return request<ExportPreparationResponse>(`/diagrams/${encodeURIComponent(diagramId)}/export`, {
    method: "POST",
    credentials,
    body: { format },
  })
}
