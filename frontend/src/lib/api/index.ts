export { ApiError, apiErrorMessage, getApiBaseUrl, readCookieValue, request } from "@/lib/api/client"
export type { ApiRequestOptions } from "@/lib/api/client"
export {
  clearCredentials,
  fetchCurrentUser,
  login,
  loginUser,
  logoutUser,
  readCredentials,
  registerAndLogin,
  registerUser,
  verifyCredentials,
  writeCredentials,
} from "@/lib/api/auth"
export { createProject, getProject, listProjects } from "@/lib/api/projects"
export { createDiagram, deleteDiagram, getDiagram, listDiagrams, prepareExport, updateDiagram } from "@/lib/api/diagrams"
export {
  NO_OP_CREDENTIALS,
  buildShareUrl,
  canComment,
  canEdit,
  createComment,
  createShare,
  createSharedComment,
  deleteComment,
  deleteShare,
  getSharedDiagram,
  getSharedRole,
  getSvgExportUrl,
  listComments,
  listSharedComments,
  listShares,
  listVersions,
  resolveComment,
  restoreVersion,
  updateSharedDiagram,
} from "@/lib/api/collaboration"
export type {
  DiagramCommentRequest,
  DiagramCommentResponse,
  DiagramVersionSummaryResponse,
  ShareCreateRequest,
  ShareResponse,
  ShareRole,
  SvgExportBackground,
} from "@/lib/api/collaboration"
export type {
  AuthenticatedUser,
  BackendDiagramType,
  Credentials,
  DiagramCreateRequest,
  DiagramResponse,
  DiagramSummaryResponse,
  DiagramUpdateRequest,
  ExportFormat,
  ExportPreparationResponse,
  PasswordCredentials,
  ProblemDetail,
  ProjectCreateRequest,
  ProjectResponse,
  UserResponse,
} from "@/lib/api/types"
