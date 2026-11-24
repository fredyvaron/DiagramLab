import { ApiError, apiErrorMessage } from "@/lib/api/client"

const EXPIRED_SHARE_MESSAGE =
  "Este enlace compartido ya no es válido o ha caducado. Pide uno nuevo."

function decodeQueryToken(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ""
  try {
    return decodeURIComponent(trimmed).trim()
  } catch {
    // Tokens may contain literal '%' characters; keep the original value.
    return trimmed
  }
}

/**
 * Lee el token de share del fragmento (#share=...) con prioridad sobre la query (?share=...).
 * El fragmento se decodifica con URLSearchParams; la query se decodifica de forma defensiva
 * para mantener compatibilidad con los enlaces antiguos.
 */
export function readShareToken(queryValue: string | null, hash: string): string | null {
  const rawHash = typeof hash === "string" && hash.startsWith("#") ? hash.slice(1) : hash
  const fragmentToken = new URLSearchParams(rawHash ?? "").get("share")

  if (fragmentToken !== null) {
    const token = fragmentToken.trim()
    if (token) return token
  }

  if (queryValue === null) return null
  const token = decodeQueryToken(queryValue)
  return token || null
}

function isSharePermissionError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 403 || error.status === 404
  if (typeof error !== "object" || error === null) return false
  const candidate = error as { name?: unknown; status?: unknown }
  return (
    candidate.name === "ApiError" &&
    (candidate.status === 403 || candidate.status === 404)
  )
}

/** Mensaje de carga para enlaces compartidos; el resto de errores usa el formato estándar de la API. */
export function shareLoadErrorMessage(error: unknown, hasShare: boolean): string {
  if (hasShare && isSharePermissionError(error)) return EXPIRED_SHARE_MESSAGE
  return apiErrorMessage(error)
}
