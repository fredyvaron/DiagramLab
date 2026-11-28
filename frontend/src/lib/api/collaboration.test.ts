import { afterEach, describe, expect, it, vi } from "vitest"

import {
  buildShareUrl,
  canComment,
  canEdit,
  createSharedComment,
  getSharedDiagram,
  getSharedRole,
  listSharedComments,
  updateSharedDiagram,
  type ShareResponse,
} from "@/lib/api/collaboration"
import type { DiagramResponse, DiagramUpdateRequest } from "@/lib/api/types"

interface MockResponse {
  ok: boolean
  status: number
  clone: () => { json: () => Promise<unknown> }
  text: () => Promise<string>
}

function jsonResponse(body: unknown, status = 200): MockResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    clone: () => ({ json: async () => body }),
    text: async () => JSON.stringify(body),
  }
}

function stubFetch(response: MockResponse) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function share(overrides: Partial<ShareResponse> = {}): ShareResponse {
  return {
    id: "share-1",
    token: "tok-123",
    role: "EDITOR",
    url: "/editor/diagram-1?share=tok-123",
    expiresAt: null,
    ...overrides,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("collaboration API", () => {
  it("loads a shared diagram from the public route without duplicating the API prefix", async () => {
    const body = {
      id: "diagram-1",
      name: "Arquitectura",
      type: "SOFTWARE_ARCHITECTURE",
      projectId: "project-1",
      content: "{}",
      schemaVersion: 2,
      version: 7,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-02T00:00:00Z",
    }
    const fetchMock = stubFetch(jsonResponse(body))

    const result = await getSharedDiagram("tok/123")

    expect(result).toEqual(body)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/shared/tok%2F123/diagram")
    expect(init.method).toBe("GET")
    expect(init.credentials).toBe("include")
  })

  it("reads the role from the public route and unwraps it", async () => {
    const fetchMock = stubFetch(jsonResponse({ role: "COMMENTER" }))

    await expect(getSharedRole("tok-123")).resolves.toBe("COMMENTER")

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/shared/tok-123/role")
  })

  it("updates a shared diagram with PUT on the public route", async () => {
    const body: DiagramResponse = {
      id: "diagram-1",
      name: "Arquitectura",
      type: "SOFTWARE_ARCHITECTURE",
      projectId: "project-1",
      content: "{}",
      schemaVersion: 2,
      version: 9,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-03T00:00:00Z",
    }
    // Un navegador con sesión ya tiene la cookie emitida por /auth/csrf.
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=test-token" })
    const fetchMock = stubFetch(jsonResponse(body))
    const input: DiagramUpdateRequest = {
      name: body.name,
      type: body.type,
      content: body.content,
      schemaVersion: body.schemaVersion,
      expectedVersion: 8,
    }

    await expect(updateSharedDiagram("tok-123", input)).resolves.toEqual(body)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/shared/tok-123/diagram")
    expect(init.method).toBe("PUT")
    expect(init.credentials).toBe("include")
    expect((init.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("test-token")
    expect(init.body).toBe(JSON.stringify(input))
  })

  it("lists and creates comments through the public share routes", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=test-token" })
    const fetchMock = stubFetch(jsonResponse([]))
    await expect(listSharedComments("tok-123")).resolves.toEqual([])
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe("/api/v1/shared/tok-123/comments")

    const createFetchMock = stubFetch(jsonResponse({ id: "c1", body: "Hola" }))
    await createSharedComment("tok-123", "Hola")
    const [url, init] = createFetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/shared/tok-123/comments")
    expect(init.method).toBe("POST")
    expect((init.headers as Record<string, string>)["X-XSRF-TOKEN"]).toBe("test-token")
    expect(init.body).toBe(JSON.stringify({ body: "Hola" }))
  })

  it("resolves a relative share path against the window origin", () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:5173" } })

    expect(buildShareUrl(share())).toBe("http://localhost:5173/editor/diagram-1?share=tok-123")
  })

  it("keeps absolute share URLs unchanged", () => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:5173" } })
    const absolute = "https://diagramlab.example.com/editor/diagram-1?share=tok-123"

    expect(buildShareUrl(share({ url: absolute }))).toBe(absolute)
  })

  it("returns relative share paths untouched during SSR", () => {
    vi.stubGlobal("window", undefined)

    expect(buildShareUrl(share())).toBe("/editor/diagram-1?share=tok-123")
  })

  it("derives permissions from the share role", () => {
    expect(canComment("VIEWER")).toBe(false)
    expect(canComment("COMMENTER")).toBe(true)
    expect(canComment("EDITOR")).toBe(true)
    expect(canComment(null)).toBe(false)
    expect(canEdit("COMMENTER")).toBe(false)
    expect(canEdit("EDITOR")).toBe(true)
  })
})
