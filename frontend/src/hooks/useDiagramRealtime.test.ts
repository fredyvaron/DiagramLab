import { describe, expect, it } from "vitest"

import {
  getParticipantColor,
  resolveWebSocketUrl,
  serializeRealtimeContent,
} from "@/hooks/useDiagramRealtime"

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
