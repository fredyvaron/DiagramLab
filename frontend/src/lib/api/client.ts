import type { Credentials, ProblemDetail } from "@/lib/api/types"

const FALLBACK_BASE_URL = "/api/v1"
const CSRF_COOKIE_NAME = "XSRF-TOKEN"
const CSRF_HEADER_NAME = "X-XSRF-TOKEN"

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL
  const base = typeof configured === "string" && configured.trim() ? configured.trim() : FALLBACK_BASE_URL
  return base.replace(/\/+$/, "")
}

export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetail | null

  constructor(message: string, status: number, problem: ProblemDetail | null = null) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.problem = problem
  }

  get fieldErrors(): Record<string, string> {
    return this.problem?.errors ?? {}
  }
}

/**
 * Reads a cookie by name from `document.cookie`.
 *
 * A cookie source can be supplied explicitly, which also keeps the helper
 * usable in SSR/tests where `document` is not defined.
 */
export function readCookieValue(name: string, cookieSource?: string): string | null {
  const source =
    cookieSource ?? (typeof document === "undefined" || typeof document.cookie !== "string" ? "" : document.cookie)
  if (!source) return null

  for (const entry of source.split(";")) {
    const separator = entry.indexOf("=")
    if (separator < 0) continue
    if (entry.slice(0, separator).trim() !== name) continue

    const rawValue = entry.slice(separator + 1).trim()
    if (!rawValue) return ""
    try {
      return decodeURIComponent(rawValue)
    } catch {
      return rawValue
    }
  }
  return null
}

function readCsrfToken(): string | null {
  return readCookieValue(CSRF_COOKIE_NAME)
}

let csrfBootstrap: Promise<void> | null = null

/**
 * El backend usa CookieCsrfTokenRepository: el token viaja en la cookie XSRF-TOKEN y se
 * devuelve en la cabecera X-XSRF-TOKEN. La cookie no se emite hasta que se pide
 * /auth/csrf, así que una sesión restaurada (o un login reciente) necesita pedirla
 * antes del primer POST/PUT. Se comparte la promesa para no duplicar peticiones.
 */
async function ensureCsrfCookie(path: string): Promise<void> {
  if (path === "/auth/login" || path === "/users") return
  if (readCsrfToken()) return
  if (!csrfBootstrap) {
    csrfBootstrap = request<void>("/auth/csrf")
      .catch(() => undefined)
      .finally(() => {
        csrfBootstrap = null
      })
  }
  await csrfBootstrap
}

async function readProblem(response: Response): Promise<ProblemDetail | null> {
  try {
    const raw: unknown = await response.clone().json()
    if (typeof raw === "object" && raw !== null) return raw as ProblemDetail
  } catch {
    // The backend may return a non-JSON body for gateway or security errors.
  }
  return null
}

export function toApiError(response: Response, problem: ProblemDetail | null): ApiError {
  const detail = problem?.detail?.trim()
  const title = problem?.title?.trim()
  const firstFieldError = Object.values(problem?.errors ?? {})[0]
  const message = detail || firstFieldError || title || `Error del servidor (${response.status}).`
  return new ApiError(message, response.status, problem)
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  /**
   * No-op kept for backwards compatibility with existing call sites.
   * It no longer carries passwords or Authorization headers: authentication
   * travels in an HttpOnly session cookie managed by the browser.
   */
  credentials?: Credentials | null
  signal?: AbortSignal
}

export function apiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return "No se pudo conectar con el servidor."
}

export async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" }
  if (options.body !== undefined) headers["Content-Type"] = "application/json"

  const method = (options.method ?? "GET").toUpperCase()
  if (method !== "GET" && method !== "HEAD") {
    await ensureCsrfCookie(path)
    const csrfToken = readCsrfToken()
    if (csrfToken) headers[CSRF_HEADER_NAME] = csrfToken
  }

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      credentials: "include",
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error
    throw new ApiError("No se pudo conectar con el servidor. Revisa que la API esté disponible.", 0)
  }

  if (!response.ok) {
    throw toApiError(response, await readProblem(response))
  }
  if (response.status === 204) return undefined as T

  const text = await response.text()
  if (!text) return undefined as T
  try {
    return JSON.parse(text) as T
  } catch {
    throw new ApiError("La API devolvió una respuesta inválida.", response.status)
  }
}
