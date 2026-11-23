import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/api/diagrams", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/diagrams")>()
  return { ...actual, getDiagram: vi.fn(), updateDiagram: vi.fn() }
})

vi.mock("@/lib/api/collaboration", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/collaboration")>()
  return { ...actual, updateSharedDiagram: vi.fn() }
})

import { createHistory } from "@/features/diagram/history"
import { parseDiagram, serializeDiagram, stringifyDiagram } from "@/features/diagram/serialization"
import { ApiError } from "@/lib/api/client"
import { updateSharedDiagram } from "@/lib/api/collaboration"
import { getDiagram, updateDiagram } from "@/lib/api/diagrams"
import type { DiagramResponse } from "@/lib/api/types"
import { useDiagramStore } from "@/store/diagramStore"

const credentials = { email: "ana@ejemplo.com" }

function remoteResponse(version: number): DiagramResponse {
  return {
    id: "remote-1",
    name: "Local",
    type: "GENERIC",
    projectId: "project-1",
    content: documentRaw("Local"),
    schemaVersion: 2,
    version,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-02T00:00:00Z",
  }
}

function documentRaw(name: string): string {
  return stringifyDiagram(
    serializeDiagram("diagram-1", "GENERIC", name, {
      nodes: [],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
    }),
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  useDiagramStore.setState({
    diagramId: "diagram-1",
    remoteId: "remote-1",
    apiCredentials: credentials,
    engine: "GENERIC",
    name: "Local",
    createdAt: "2026-01-01T00:00:00Z",
    savedAt: "2026-01-01T00:00:00Z",
    version: 4,
    shareToken: null,
    shareRole: null,
    history: createHistory({ nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } }),
    hasCustomViewport: false,
    isDirty: true,
    saveStatus: "idle",
    saveError: null,
    statusMessage: null,
  })
  vi.stubGlobal("window", {
    localStorage: { getItem: () => null, setItem: () => undefined },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("collaboration store", () => {
  it("applies a remote snapshot without marking it dirty and stores its version", () => {
    const savedAt = useDiagramStore.getState().savedAt

    const applied = useDiagramStore.getState().applyRemoteSnapshot(documentRaw("Remoto"), 9)

    expect(applied).toBe(true)
    const state = useDiagramStore.getState()
    expect(state.name).toBe("Remoto")
    expect(state.version).toBe(9)
    expect(state.isDirty).toBe(false)
    expect(state.saveStatus).toBe("saved")
    expect(state.saveError).toBeNull()
    expect(state.statusMessage).toBe("Cambios recibidos de otro participante.")
    expect(state.savedAt).toBe(savedAt)
  })

  it("rejects an invalid remote snapshot without changing the version", () => {
    const applied = useDiagramStore.getState().applyRemoteSnapshot("{", 12)

    expect(applied).toBe(false)
    expect(useDiagramStore.getState().version).toBe(4)
    expect(useDiagramStore.getState().isDirty).toBe(true)
  })

  it("reapplies the document when initialize receives a new version", () => {
    const first = parseDiagram(documentRaw("Primero"))
    const second = parseDiagram(documentRaw("Segundo"))

    useDiagramStore.getState().initialize("diagram-1", "GENERIC", "Local", {
      document: first,
      remoteId: "remote-1",
      version: 2,
    })
    expect(useDiagramStore.getState().name).toBe("Primero")
    expect(useDiagramStore.getState().version).toBe(2)

    useDiagramStore.getState().initialize("diagram-1", "GENERIC", "Local", {
      document: second,
      remoteId: "remote-1",
      version: 3,
    })
    expect(useDiagramStore.getState().name).toBe("Segundo")
    expect(useDiagramStore.getState().version).toBe(3)

    useDiagramStore.setState({ statusMessage: "MARCA" })
    useDiagramStore.getState().initialize("diagram-1", "GENERIC", "Local", {
      document: first,
      remoteId: "remote-1",
      version: 3,
    })
    expect(useDiagramStore.getState().name).toBe("Segundo")
    expect(useDiagramStore.getState().statusMessage).toBe("MARCA")
  })

  it("sends the loaded version as expectedVersion and adopts the response version", async () => {
    vi.mocked(updateDiagram).mockResolvedValue(remoteResponse(8))

    const saved = await useDiagramStore.getState().save()

    expect(saved).toBe(true)
    expect(updateDiagram).toHaveBeenCalledWith(
      credentials,
      "remote-1",
      expect.objectContaining({ expectedVersion: 4 }),
    )
    const state = useDiagramStore.getState()
    expect(state.version).toBe(8)
    expect(state.isDirty).toBe(false)
    expect(state.saveStatus).toBe("saved")
  })

  it("keeps the dirty state and shows a clear message on a 409 conflict", async () => {
    vi.mocked(updateDiagram).mockRejectedValue(new ApiError("Conflicto", 409))

    const saved = await useDiagramStore.getState().save()

    expect(saved).toBe(false)
    const state = useDiagramStore.getState()
    expect(state.isDirty).toBe(true)
    expect(state.saveStatus).toBe("error")
    expect(state.saveError).toBe(
      "Otro usuario guardó cambios después de que los cargaras. Recarga o restaura una versión antes de volver a guardar.",
    )
    expect(state.version).toBe(4)
  })

  it("stores the version returned when restoring from the API", async () => {
    vi.mocked(getDiagram).mockResolvedValue(remoteResponse(11))

    const restored = await useDiagramStore.getState().restore()

    expect(restored).toBe(true)
    expect(useDiagramStore.getState().version).toBe(11)
  })

  it("saves an EDITOR guest through the shared endpoint and adopts its version", async () => {
    useDiagramStore.getState().setShareContext("tok-123", "EDITOR")
    vi.mocked(updateSharedDiagram).mockResolvedValue(remoteResponse(10))

    const saved = await useDiagramStore.getState().save()

    expect(saved).toBe(true)
    expect(updateSharedDiagram).toHaveBeenCalledWith(
      "tok-123",
      expect.objectContaining({ expectedVersion: 4 }),
    )
    expect(updateDiagram).not.toHaveBeenCalled()
    const state = useDiagramStore.getState()
    expect(state.version).toBe(10)
    expect(state.isDirty).toBe(false)
    expect(state.saveStatus).toBe("saved")
  })

  it("does not call any save API for a VIEWER guest", async () => {
    useDiagramStore.getState().setShareContext("tok-123", "VIEWER")

    const saved = await useDiagramStore.getState().save()

    expect(saved).toBe(false)
    expect(updateSharedDiagram).not.toHaveBeenCalled()
    expect(updateDiagram).not.toHaveBeenCalled()
    const state = useDiagramStore.getState()
    expect(state.saveStatus).toBe("error")
    expect(state.isDirty).toBe(true)
    expect(state.saveError).toBe("Tu rol en este enlace compartido no permite guardar cambios.")
  })

  it("reports a shared 409 conflict with the same clear message", async () => {
    useDiagramStore.getState().setShareContext("tok-123", "EDITOR")
    vi.mocked(updateSharedDiagram).mockRejectedValue(new ApiError("Conflicto", 409))

    const saved = await useDiagramStore.getState().save()

    expect(saved).toBe(false)
    expect(useDiagramStore.getState().saveError).toBe(
      "Otro usuario guardó cambios después de que los cargaras. Recarga o restaura una versión antes de volver a guardar.",
    )
    expect(useDiagramStore.getState().isDirty).toBe(true)
  })

  it("preserves the share context when initialize runs", () => {
    useDiagramStore.getState().setShareContext("tok-123", "COMMENTER")

    useDiagramStore.getState().initialize("diagram-1", "GENERIC", "Local", {
      document: parseDiagram(documentRaw("Local")),
      remoteId: "remote-1",
      version: 5,
    })

    expect(useDiagramStore.getState().shareToken).toBe("tok-123")
    expect(useDiagramStore.getState().shareRole).toBe("COMMENTER")
  })
})
