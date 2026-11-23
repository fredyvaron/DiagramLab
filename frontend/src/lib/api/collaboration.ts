import { getApiBaseUrl, request, type ApiRequestOptions } from "@/lib/api/client"
import type { Credentials, DiagramResponse, DiagramUpdateRequest } from "@/lib/api/types"

/**
 * The API client already sends the HttpOnly session cookie, so callers only
 * need to pass a no-op identity to keep the signature used by other modules.
 */
export const NO_OP_CREDENTIALS: Credentials = { email: "" }

export type ShareRole = "VIEWER" | "COMMENTER" | "EDITOR"

export type SvgExportBackground = "transparent" | "white"

export interface DiagramCommentRequest {
  body: string
}

export interface DiagramCommentResponse {
  id: string
  diagramId: string
  authorId: string
  authorName: string
  authorEmail: string
  body: string
  resolved: boolean
  createdAt: string
}

export interface DiagramVersionSummaryResponse {
  id: string
  versionNumber: number
  name: string | null
  createdAt: string
}

export interface ShareCreateRequest {
  role: ShareRole
  expiresAt: string | null
}

export interface ShareResponse {
  id: string
  token: string
  role: ShareRole
  url: string
  expiresAt: string | null
}

function patchOptions(options: Omit<ApiRequestOptions, "method">): ApiRequestOptions {
  return { ...options, method: "PATCH" }
}

/** Roles allowed to create comments on a shared diagram. */
export function canComment(role: ShareRole | null | undefined): boolean {
  return role === "COMMENTER" || role === "EDITOR"
}

/** Roles allowed to edit and broadcast diagram changes. */
export function canEdit(role: ShareRole | null | undefined): boolean {
  return role === "EDITOR"
}

export function listComments(
  credentials: Credentials,
  diagramId: string,
): Promise<DiagramCommentResponse[]> {
  return request<DiagramCommentResponse[]>(`/diagrams/${encodeURIComponent(diagramId)}/comments`, {
    credentials,
  })
}

export function createComment(
  credentials: Credentials,
  diagramId: string,
  body: string,
): Promise<DiagramCommentResponse> {
  const payload: DiagramCommentRequest = { body }
  return request<DiagramCommentResponse>(`/diagrams/${encodeURIComponent(diagramId)}/comments`, {
    method: "POST",
    credentials,
    body: payload,
  })
}

/** Reads a shared diagram without requiring an authenticated session. */
export function getSharedDiagram(token: string): Promise<DiagramResponse> {
  return request<DiagramResponse>(`/shared/${encodeURIComponent(token)}/diagram`)
}

/** Resolves the role granted by a share link for the current browser session. */
export function getSharedRole(token: string): Promise<ShareRole> {
  return request<{ role: ShareRole }>(`/shared/${encodeURIComponent(token)}/role`).then(
    (response) => response.role,
  )
}

/** Persists a diagram through a share link; the backend enforces the EDITOR role. */
export function updateSharedDiagram(
  token: string,
  input: DiagramUpdateRequest,
): Promise<DiagramResponse> {
  return request<DiagramResponse>(`/shared/${encodeURIComponent(token)}/diagram`, {
    method: "PUT",
    body: input,
  })
}

export function listSharedComments(token: string): Promise<DiagramCommentResponse[]> {
  return request<DiagramCommentResponse[]>(`/shared/${encodeURIComponent(token)}/comments`)
}

export function createSharedComment(token: string, body: string): Promise<DiagramCommentResponse> {
  const payload: DiagramCommentRequest = { body }
  return request<DiagramCommentResponse>(`/shared/${encodeURIComponent(token)}/comments`, {
    method: "POST",
    body: payload,
  })
}

export function resolveComment(
  credentials: Credentials,
  diagramId: string,
  commentId: string,
): Promise<DiagramCommentResponse> {
  return request<DiagramCommentResponse>(
    `/diagrams/${encodeURIComponent(diagramId)}/comments/${encodeURIComponent(commentId)}/resolve`,
    patchOptions({ credentials }),
  )
}

export function deleteComment(
  credentials: Credentials,
  diagramId: string,
  commentId: string,
): Promise<void> {
  return request<void>(
    `/diagrams/${encodeURIComponent(diagramId)}/comments/${encodeURIComponent(commentId)}`,
    { method: "DELETE", credentials },
  )
}

export function listVersions(
  credentials: Credentials,
  diagramId: string,
): Promise<DiagramVersionSummaryResponse[]> {
  return request<DiagramVersionSummaryResponse[]>(`/diagrams/${encodeURIComponent(diagramId)}/versions`, {
    credentials,
  })
}

export function restoreVersion(
  credentials: Credentials,
  diagramId: string,
  versionId: string,
): Promise<DiagramResponse> {
  return request<DiagramResponse>(
    `/diagrams/${encodeURIComponent(diagramId)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST", credentials },
  )
}

export function listShares(credentials: Credentials, diagramId: string): Promise<ShareResponse[]> {
  return request<ShareResponse[]>(`/diagrams/${encodeURIComponent(diagramId)}/shares`, { credentials })
}

export function createShare(
  credentials: Credentials,
  diagramId: string,
  role: ShareRole,
  expiresAt: string | null = null,
): Promise<ShareResponse> {
  const payload: ShareCreateRequest = { role, expiresAt }
  return request<ShareResponse>(`/diagrams/${encodeURIComponent(diagramId)}/shares`, {
    method: "POST",
    credentials,
    body: payload,
  })
}

export function deleteShare(
  credentials: Credentials,
  diagramId: string,
  shareId: string,
): Promise<void> {
  return request<void>(
    `/diagrams/${encodeURIComponent(diagramId)}/shares/${encodeURIComponent(shareId)}`,
    { method: "DELETE", credentials },
  )
}

export function getSvgExportUrl(
  diagramId: string,
  background: SvgExportBackground = "transparent",
): string {
  const query = `?background=${encodeURIComponent(background)}`
  return `${getApiBaseUrl()}/diagrams/${encodeURIComponent(diagramId)}/export/svg${query}`
}

/** The backend may return an absolute URL or a public path; both target the editor app. */
export function buildShareUrl(share: ShareResponse): string {
  if (/^https?:\/\//i.test(share.url)) return share.url
  if (!share.url.startsWith("/")) return share.url
  if (typeof window === "undefined") return share.url
  return new URL(share.url, window.location.origin).toString()
}
