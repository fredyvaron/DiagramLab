import { randomUUID } from "node:crypto"

import { expect, request, type APIRequestContext, type APIResponse, type Browser, type BrowserContext, type Page } from "@playwright/test"

export const API_BASE_URL = process.env.DIAGRAMLAB_API_URL ?? "http://localhost:8081"
const SHARE_EXPIRATION_MS = 60 * 60 * 1000

export type ShareRole = "VIEWER" | "COMMENTER" | "EDITOR"
export type DiagramType = "SOFTWARE_ARCHITECTURE" | "UML_CLASS" | "MIND_MAP" | "GENERIC"

export interface TestUser {
  name: string
  email: string
  password: string
}

export interface ProjectFixture {
  id: string
  name: string
}

export interface DiagramFixture {
  id: string
  name: string
  type: DiagramType
  projectId: string
  content: string
}

export interface ShareFixture {
  id: string
  token: string
  role: ShareRole
  url: string
  expiresAt: string | null
}

export function createTestUser(prefix = "e2e"): TestUser {
  const stamp = Date.now()
  return {
    name: `E2E ${prefix} ${stamp}`,
    email: `${prefix}-${stamp}-${randomUUID().slice(0, 8)}@example.com`,
    password: "DiagramLab!2026",
  }
}

async function ensureOk(response: APIResponse, action: string): Promise<void> {
  if (response.ok()) return
  const body = await response.text()
  throw new Error(`${action} falló (${response.status()}): ${body}`)
}

async function readJson<T>(response: APIResponse, action: string): Promise<T> {
  await ensureOk(response, action)
  return (await response.json()) as T
}

export interface AuthenticatedApi {
  get(path: string): Promise<APIResponse>
  post(path: string, data?: unknown): Promise<APIResponse>
  put(path: string, data?: unknown): Promise<APIResponse>
  dispose(): Promise<void>
}

/** Sends the CSRF token on every unsafe request; the session cookie travels automatically. */
function withSession(api: APIRequestContext): AuthenticatedApi {
  async function csrfHeaders(): Promise<Record<string, string>> {
    const response = await api.get("/api/v1/auth/csrf")
    const token = await readJson<{ token: string; headerName: string }>(response, "Obtener CSRF")
    return { [token.headerName]: token.token }
  }

  return {
    get: (path) => api.get(path),
    post: async (path, data) => api.post(path, { data, headers: await csrfHeaders() }),
    put: async (path, data) => api.put(path, { data, headers: await csrfHeaders() }),
    dispose: () => api.dispose(),
  }
}

export async function registerUser(api: APIRequestContext, user: TestUser): Promise<void> {
  await ensureOk(
    await api.post("/api/v1/users", {
      data: { name: user.name, email: user.email, password: user.password },
    }),
    "Registrar usuario",
  )
}

/** Logs in with the already registered user and returns a session-aware API wrapper. */
export async function createAuthenticatedApiContext(user: TestUser): Promise<AuthenticatedApi> {
  const api = await request.newContext({ baseURL: API_BASE_URL })
  try {
    await ensureOk(
      await api.post("/api/v1/auth/login", {
        data: { email: user.email, password: user.password },
      }),
      "Iniciar sesión por API",
    )
    return withSession(api)
  } catch (error) {
    await api.dispose()
    throw error
  }
}

export async function createProject(api: AuthenticatedApi, name: string): Promise<ProjectFixture> {
  const response = await api.post("/api/v1/projects", {
    data: { name, description: "Proyecto creado por la suite E2E" },
  })
  return readJson<ProjectFixture>(response, "Crear proyecto")
}

/** A document accepted by both the backend validator and the frontend serializer. */
export function emptyDiagramContent(id: string, name: string, type: DiagramType): string {
  const now = new Date().toISOString()
  return JSON.stringify({
    version: 1,
    schemaVersion: 2,
    id,
    engine: type,
    name,
    createdAt: now,
    savedAt: now,
    updatedAt: now,
    snapshot: { nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } },
  })
}

export async function createDiagram(
  api: AuthenticatedApi,
  projectId: string,
  name: string,
  type: DiagramType = "SOFTWARE_ARCHITECTURE",
): Promise<DiagramFixture> {
  const id = randomUUID()
  const response = await api.post("/api/v1/diagrams", {
    data: {
      name,
      type,
      projectId,
      content: emptyDiagramContent(id, name, type),
      schemaVersion: 2,
    },
  })
  return readJson<DiagramFixture>(response, "Crear diagrama")
}

export async function createProjectAndDiagram(
  api: AuthenticatedApi,
  name: string,
): Promise<{ project: ProjectFixture; diagram: DiagramFixture }> {
  const project = await createProject(api, `${name} (proyecto)`)
  const diagram = await createDiagram(api, project.id, name)
  return { project, diagram }
}

export async function createShare(
  api: AuthenticatedApi,
  diagramId: string,
  role: ShareRole,
): Promise<ShareFixture> {
  const response = await api.post(`/api/v1/diagrams/${diagramId}/shares`, {
    data: {
      role,
      expiresAt: new Date(Date.now() + SHARE_EXPIRATION_MS).toISOString(),
    },
  })
  return readJson<ShareFixture>(response, `Crear share ${role}`)
}

export function shareTokenFromUrl(url: string): string {
  const parsed = new URL(url, API_BASE_URL)
  const queryToken = parsed.searchParams.get("share")
  if (queryToken) return queryToken

  const fragmentToken = /(?:^#|&)share=([^&]+)/.exec(parsed.hash)?.[1]
  if (fragmentToken) return decodeURIComponent(fragmentToken)

  throw new Error(`La URL compartida no contiene un token: ${url}`)
}

/**
 * Normalizes both the new `#share=` links and the legacy `?share=` links to the
 * query form, which the editor supports for backwards compatibility.
 */
export function shareUrlForNavigation(url: string): string {
  const parsed = new URL(url, API_BASE_URL)
  parsed.search = ""
  parsed.searchParams.set("share", shareTokenFromUrl(url))
  parsed.hash = ""
  return `${parsed.pathname}${parsed.search}`
}

/** The app currently exposes login through a dialog; `/login` is supported if present. */
export async function loginViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto("/login")
  try {
    await page.locator("#auth-email").waitFor({ state: "visible", timeout: 2_000 })
  } catch {
    await page.goto("/dashboard")
    await page.getByRole("button", { name: "Iniciar sesión" }).click()
    await page.locator("#auth-email").waitFor({ state: "visible" })
  }

  const dialog = page.getByRole("dialog")
  const scope = (await dialog.count()) > 0 ? dialog : page
  await scope.locator("#auth-email").fill(user.email)
  await scope.locator("#auth-password").fill(user.password)
  await scope.getByRole("button", { name: "Iniciar sesión" }).last().click()

  await expect(page.getByRole("button", { name: "Menú de perfil" })).toBeVisible()
}

/** Keeps a stale editor offline so realtime updates cannot hide a version conflict. */
export async function disableRealtime(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    class SilentWebSocket {
      static readonly CONNECTING = 0
      static readonly OPEN = 1
      static readonly CLOSING = 2
      static readonly CLOSED = 3
      readonly CONNECTING = 0
      readonly OPEN = 1
      readonly CLOSING = 2
      readonly CLOSED = 3
      readonly readyState = 0
      binaryType: BinaryType = "blob"
      onopen: ((event: Event) => void) | null = null
      onclose: ((event: CloseEvent) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      onmessage: ((event: MessageEvent) => void) | null = null

      constructor(readonly url: string) {}

      addEventListener(): void {}
      removeEventListener(): void {}
      dispatchEvent(): boolean {
        return true
      }
      send(): void {}
      close(): void {}
    }

    Object.defineProperty(window, "WebSocket", {
      configurable: true,
      writable: true,
      value: SilentWebSocket,
    })
  })
}

export async function openSharedDiagram(
  browser: Browser,
  shareUrl: string,
  options: { disableRealtime?: boolean; useLegacyQuery?: boolean } = {},
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  if (options.disableRealtime) await disableRealtime(context)
  const page = await context.newPage()
  // By default exercise the new fragment URL; opt into the legacy query only for compatibility.
  await page.goto(options.useLegacyQuery ? shareUrlForNavigation(shareUrl) : shareUrl)
  await expect(page.locator("[data-diagram-canvas]")).toBeVisible()
  await expect(page.getByText(/Enlace compartido/)).toBeVisible()
  return { context, page }
}

export async function expectConflictMessage(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      const visible = await page.getByText(/Otro usuario guardó cambios/).count()
      const titled = await page.locator('[title*="Otro usuario guardó cambios"]').count()
      return visible + titled
    })
    .toBeGreaterThan(0)
}
