import { request } from "@/lib/api/client"
import type { Credentials, ProjectCreateRequest, ProjectResponse } from "@/lib/api/types"

export function listProjects(credentials: Credentials): Promise<ProjectResponse[]> {
  return request<ProjectResponse[]>("/projects", { credentials })
}

export function getProject(credentials: Credentials, id: string): Promise<ProjectResponse> {
  return request<ProjectResponse>(`/projects/${encodeURIComponent(id)}`, { credentials })
}

export function createProject(
  credentials: Credentials,
  input: ProjectCreateRequest,
): Promise<ProjectResponse> {
  return request<ProjectResponse>("/projects", {
    method: "POST",
    credentials,
    body: input,
  })
}
