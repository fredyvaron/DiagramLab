import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ApiError,
  apiErrorMessage,
  getApiBaseUrl,
  readCookieValue,
  request,
  toApiError,
} from "@/lib/api/client"
import type { Credentials } from "@/lib/api/types"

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

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("api client", () => {
  it("uses a relative base url by default", () => {
    expect(getApiBaseUrl()).toBe("/api/v1")
  })

  it("parses cookies by name, including encoded values and SSR", () => {
    expect(readCookieValue("XSRF-TOKEN", "a=1; XSRF-TOKEN=token%2Bvalue; b=2")).toBe("token+value")
    expect(readCookieValue("XSRF-TOKEN", "XSRF-TOKEN=%E0%A4%A")).toBe("%E0%A4%A")
    expect(readCookieValue("missing", "XSRF-TOKEN=abc")).toBeNull()
    expect(readCookieValue("XSRF-TOKEN")).toBeNull()
  })

  it("reads the token from document.cookie when available", () => {
    vi.stubGlobal("document", { cookie: "theme=dark; XSRF-TOKEN=from-document" })
    expect(readCookieValue("XSRF-TOKEN")).toBe("from-document")
  })

  it("sends session cookies on GET requests without Basic Auth", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=csrf-abc; theme=dark" })
    const fetchMock = stubFetch(jsonResponse([]))

    await request("/projects")

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/projects")
    expect(init.credentials).toBe("include")
    expect(init.method).toBe("GET")
    expect(init.headers).toEqual({ Accept: "application/json" })
    expect(JSON.stringify(init)).not.toContain("Authorization")
  })

  it("adds the CSRF header to mutating requests and ignores credentials as transport", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=csrf-abc" })
    const fetchMock = stubFetch(jsonResponse({ id: "p1" }, 201))
    const legacyCredentials = { email: "ana@ejemplo.com", password: "secreto" } as unknown as Credentials

    await request("/projects", {
      method: "POST",
      credentials: legacyCredentials,
      body: { name: "Demo" },
    })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const headers = init.headers as Record<string, string>
    expect(init.credentials).toBe("include")
    expect(headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": "csrf-abc",
    })
    expect(headers).not.toHaveProperty("Authorization")
    expect(JSON.stringify(init)).not.toContain("secreto")
    expect(init.body).toBe(JSON.stringify({ name: "Demo" }))
  })

  it("sends the CSRF header and cookies on PATCH requests", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=csrf-patch" })
    const fetchMock = stubFetch(jsonResponse({ ok: true }))

    await request("/diagrams/d1/comments/c1/resolve", { method: "PATCH" })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("/api/v1/diagrams/d1/comments/c1/resolve")
    expect(init.method).toBe("PATCH")
    expect(init.credentials).toBe("include")
    expect(init.headers).toMatchObject({
      Accept: "application/json",
      "X-XSRF-TOKEN": "csrf-patch",
    })
  })

  it("omits the CSRF header for mutating requests when no cookie is present", async () => {
    vi.stubGlobal("document", { cookie: "" })
    const fetchMock = stubFetch(jsonResponse({ ok: true }))

    await request("/projects", { method: "POST", body: { name: "Demo" } })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(init.headers).not.toHaveProperty("X-XSRF-TOKEN")
  })

  it("maps RFC 7807 problem details to readable errors from the response body", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=csrf-abc" })
    const problem = {
      type: "about:blank",
      title: "Bad Request",
      status: 400,
      detail: "El nombre es obligatorio",
      errors: { name: "El nombre es obligatorio" },
    }
    stubFetch(jsonResponse(problem, 400))

    let caught: unknown
    try {
      await request("/projects", { method: "POST", body: {} })
    } catch (error) {
      caught = error
    }

    expect(caught).toBeInstanceOf(ApiError)
    const apiError = caught as ApiError
    expect(apiError.status).toBe(400)
    expect(apiError.message).toBe("El nombre es obligatorio")
    expect(apiError.problem).toEqual(problem)
    expect(apiError.fieldErrors).toEqual({ name: "El nombre es obligatorio" })
    expect(apiErrorMessage(apiError)).toBe("El nombre es obligatorio")
  })

  it("returns undefined for empty 204 responses", async () => {
    vi.stubGlobal("document", { cookie: "XSRF-TOKEN=csrf-abc" })
    stubFetch({
      ok: true,
      status: 204,
      clone: () => ({ json: async () => null }),
      text: async () => {
        throw new Error("A 204 response has no body")
      },
    })

    await expect(request<void>("/auth/logout", { method: "POST" })).resolves.toBeUndefined()
  })

  it("falls back to field errors, titles and status messages", () => {
    const response = { status: 400 } as Response
    const error = toApiError(response, { detail: "El nombre es obligatorio", status: 400 })

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.message).toBe("El nombre es obligatorio")
    expect(apiErrorMessage(error)).toBe("El nombre es obligatorio")

    expect(toApiError({ status: 409 } as Response, { errors: { email: "Ya registrado" } }).message).toBe(
      "Ya registrado",
    )
    expect(toApiError({ status: 409 } as Response, { title: "Conflicto" }).message).toBe("Conflicto")
    expect(toApiError({ status: 409 } as Response, null).message).toBe("Error del servidor (409).")
    expect(apiErrorMessage(new Error("boom"))).toBe("boom")
    expect(apiErrorMessage(null)).toBe("No se pudo conectar con el servidor.")
  })
})
