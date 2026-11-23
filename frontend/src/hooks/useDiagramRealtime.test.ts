import { beforeEach, describe, expect, it, vi } from "vitest"

import { useCollabStore } from "@/store/collabStore"

interface Harness {
  effects: Array<() => (() => void) | void>
  published: string[]
  clients: unknown[]
}

type GlobalWithHarness = typeof globalThis & { __realtimeHarness?: Harness }

function harness(): Harness {
  const state = (globalThis as GlobalWithHarness).__realtimeHarness
  if (!state) throw new Error("Harness de tiempo real no inicializado.")
  return state
}

/**
 * The hook is exercised directly with lightweight hook stubs: no renderer is
 * needed to verify which STOMP destinations are published for each role.
 */
vi.mock("react", () => ({
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => (() => void) | void) => {
    const state = (globalThis as GlobalWithHarness).__realtimeHarness
    state?.effects.push(fn)
  },
  useRef: (initial: unknown) => ({ current: initial }),
}))

vi.mock("zustand", () => ({
  create: (
    initializer: (set: (partial: unknown) => void, get: () => unknown) => unknown,
  ) => {
    let state: Record<string, unknown> = {}
    const set = (partial: unknown) => {
      const patch =
        typeof partial === "function"
          ? (partial as (current: Record<string, unknown>) => Record<string, unknown>)(state)
          : partial
      state = { ...state, ...(patch as Record<string, unknown>) }
    }
    const get = () => state
    state = initializer(set, get) as Record<string, unknown>
    const hook = (selector: (current: Record<string, unknown>) => unknown) => selector(state)
    Object.assign(hook, { getState: get, setState: set })
    return hook
  },
}))

vi.mock("@stomp/stompjs", () => ({
  Client: class {
    connected = false
    active = false
    private readonly config: Record<string, unknown>

    constructor(config: Record<string, unknown>) {
      this.config = config
      ;(globalThis as GlobalWithHarness).__realtimeHarness?.clients.push(this)
    }

    activate() {
      this.active = true
      this.connected = true
      const onConnect = this.config.onConnect
      if (typeof onConnect === "function") onConnect()
    }

    deactivate() {
      this.connected = false
      this.active = false
      return Promise.resolve()
    }

    subscribe() {
      return { unsubscribe: () => undefined }
    }

    publish(message: { destination: string; body: string }) {
      ;(globalThis as GlobalWithHarness).__realtimeHarness?.published.push(message.destination)
    }
  },
}))

import {
  getParticipantColor,
  resolveWebSocketUrl,
  serializeRealtimeContent,
  useDiagramRealtime,
} from "@/hooks/useDiagramRealtime"

function runEffect(): () => void {
  const { effects } = harness()
  expect(effects).toHaveLength(1)
  const cleanup = effects[0]()
  return typeof cleanup === "function" ? cleanup : () => undefined
}

beforeEach(() => {
  ;(globalThis as GlobalWithHarness).__realtimeHarness = {
    effects: [],
    published: [],
    clients: [],
  }
  useCollabStore.getState().reset()
})

describe("real-time helpers", () => {
  it("derives a WebSocket URL from a relative API base URL", () => {
    const http = { protocol: "http:", host: "localhost:5173" }
    const https = { protocol: "https:", host: "diagramlab.example.com" }

    expect(resolveWebSocketUrl("/api/v1", http)).toBe("ws://localhost:5173/ws")
    expect(resolveWebSocketUrl("/api/v1/", https)).toBe("wss://diagramlab.example.com/ws")
  })

  it("switches the protocol and drops /api/v1 from absolute API URLs", () => {
    const location = { protocol: "http:", host: "localhost:5173" }

    expect(resolveWebSocketUrl("http://localhost:8081/api/v1", location)).toBe("ws://localhost:8081/ws")
    expect(resolveWebSocketUrl("https://api.example.com/api/v1/?debug=1", location)).toBe(
      "wss://api.example.com/ws",
    )
    expect(resolveWebSocketUrl("http://localhost:8081", location)).toBe("ws://localhost:8081/ws")
  })

  it("falls back to the current host for malformed absolute URLs", () => {
    expect(resolveWebSocketUrl("http://[", { protocol: "https:", host: "editor.example.com" })).toBe(
      "wss://editor.example.com/ws",
    )
  })

  it("assigns stable colors matching the backend palette", () => {
    expect(getParticipantColor("ana@ejemplo.com")).toBe("#0891B2")
    expect(getParticipantColor(" Ana@Ejemplo.com ")).toBe("#0891B2")
    expect(getParticipantColor(null)).toBe("#EA580C")
    expect(getParticipantColor("")).toBe("#EA580C")
  })

  it("serializes STOMP update content without losing JSON documents", () => {
    expect(serializeRealtimeContent('{"nodes":[]}')).toBe('{"nodes":[]}')
    expect(serializeRealtimeContent({ nodes: [] })).toBe('{"nodes":[]}')
    expect(serializeRealtimeContent(undefined)).toBe("")

    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(() => serializeRealtimeContent(circular)).not.toThrow()
    expect(serializeRealtimeContent(circular)).toBe("[object Object]")
  })
})

describe("publish permissions", () => {
  it("publishes presence, cursor and updates when every permission is granted", () => {
    const result = useDiagramRealtime({
      diagramId: "diagram-1",
      enabled: true,
      shareToken: "tok-123",
    })

    const cleanup = runEffect()
    result.sendCursor(10, 20)
    result.sendUpdate("documento")
    cleanup()

    const { published } = harness()
    expect(published).toContain("/app/diagram/diagram-1/presence.join")
    expect(published).toContain("/app/diagram/diagram-1/cursor")
    expect(published).toContain("/app/diagram/diagram-1/update")
    expect(published[published.length - 1]).toBe("/app/diagram/diagram-1/presence.leave")
  })

  it("publishes nothing for a VIEWER-equivalent participant", () => {
    const result = useDiagramRealtime({
      diagramId: "diagram-1",
      enabled: true,
      shareToken: "tok-123",
      canSendActivity: false,
      canSendUpdates: false,
    })

    const cleanup = runEffect()
    result.sendCursor(10, 20)
    result.sendUpdate("documento")
    cleanup()

    expect(harness().published).toEqual([])
  })

  it("allows presence and cursor but not updates for a COMMENTER-equivalent participant", () => {
    const result = useDiagramRealtime({
      diagramId: "diagram-1",
      enabled: true,
      canSendActivity: true,
      canSendUpdates: false,
    })

    const cleanup = runEffect()
    result.sendCursor(10, 20)
    result.sendUpdate("documento")
    cleanup()

    const { published } = harness()
    expect(published).toContain("/app/diagram/diagram-1/presence.join")
    expect(published).toContain("/app/diagram/diagram-1/cursor")
    expect(published).not.toContain("/app/diagram/diagram-1/update")
  })
})
