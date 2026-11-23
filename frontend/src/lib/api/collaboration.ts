import { getApiBaseUrl, request, type ApiRequestOptions } from "@/lib/api/client"
import type { Credentials, DiagramResponse } from "@/lib/api/types"

/**
 * The API client already sends the HttpOnly session cookie, so callers only
 * need to pass a no-op identity to keep the signature used by other modules.
 */
export const NO_OP_CREDENTIALS: Credentials = { email: "" }

export type ShareRole = "VIEWER" | "COMMENTER" | "EDITOR"

export type SvgExportBackground = "transparent" | "white" | "canvas"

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

/**
 * `request` intentionally exposes only the verbs used before collaboration.
 * PATCH is still sent verbatim at runtime and keeps the CSRF behaviour.
 */
function patchOptions(options: Omit<ApiRequestOptions, "method">): ApiRequestOptions {
  return { ...options, method: "PATCH" as ApiRequestOptions["method"] }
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

/** The backend stores a relative public path; make it usable from the browser. */
export function buildShareUrl(share: ShareResponse): string {
  if (/^https?:\/\//i.test(share.url)) return share.url
  const base = getApiBaseUrl()
  if (/^https?:\/\//i.test(base)) return new URL(share.url, base).toString()
  if (typeof window !== "undefined") return new URL(share.url, window.location.origin).toString()
  return share.url
}
