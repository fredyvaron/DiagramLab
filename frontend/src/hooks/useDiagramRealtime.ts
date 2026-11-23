import { useCallback, useEffect, useRef } from "react"
import { Client, type IMessage } from "@stomp/stompjs"

import { getApiBaseUrl } from "@/lib/api/client"
import { useCollabStore } from "@/store/collabStore"
import type { ConnectionState, CursorEvent, Participant } from "@/store/collabStore"

export type { ConnectionState, CursorEvent, Participant, RemoteSnapshot } from "@/store/collabStore"

const CURSOR_THROTTLE_MS = 80
const RECONNECT_BASE_MS = 500
const RECONNECT_MAX_MS = 8000
const SHARE_TOKEN_HEADER = "X-Share-Token"
const API_V1_SUFFIX = /\/api\/v1\/?$/i
const PARTICIPANT_COLORS = [
  "#2563EB",
  "#16A34A",
  "#DC2626",
  "#9333EA",
  "#0891B2",
  "#EA580C",
  "#DB2777",
  "#4F46E5",
]

export interface UseDiagramRealtimeOptions {
  diagramId: string | null
  enabled: boolean
  shareToken?: string | null
  onRemoteUpdate?: () => void
  /** Presence and cursor messages; viewers can still receive updates. */
  canSendActivity?: boolean
  /** Diagram update messages; only editors should publish them. */
  canSendUpdates?: boolean
}

export interface UseDiagramRealtimeResult {
  connectionState: ConnectionState
  participants: Participant[]
  cursors: Record<string, CursorEvent>
  sendUpdate: (content: unknown, version?: number) => void
  sendCursor: (x: number, y: number) => void
}

/** Derives the raw WebSocket endpoint from the configured HTTP API base URL. */
export function resolveWebSocketUrl(
  apiBaseUrl: string = getApiBaseUrl(),
  locationLike?: { protocol: string; host: string },
): string {
  const base = apiBaseUrl.trim().replace(/\/+$/, "")

  if (/^https?:\/\//i.test(base)) {
    try {
      const url = new URL(base)
      url.protocol = url.protocol.toLowerCase() === "https:" ? "wss:" : "ws:"
      const path = url.pathname.replace(API_V1_SUFFIX, "").replace(/\/+$/, "")
      url.pathname = `${path}/ws`
      url.search = ""
      url.hash = ""
      return url.toString()
    } catch {
      // A malformed absolute URL falls back to the current origin.
    }
  }

  const protocol =
    locationLike?.protocol ?? (typeof window !== "undefined" ? window.location.protocol : "http:")
  const host = locationLike?.host ?? (typeof window !== "undefined" ? window.location.host : "localhost")
  return `${protocol === "https:" ? "wss" : "ws"}://${host}/ws`
}

/** Mirrors the backend StableColorResolver so colors stay stable for guests. */
export function getParticipantColor(email: string | null | undefined): string {
  const normalized = (email ?? "").trim().toLowerCase()
  const bytes =
    typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(normalized)
      : Uint8Array.from(normalized.split(""), (char) => char.charCodeAt(0))

  let hash = 0x811c9dc5
  for (const byte of bytes) {
    hash ^= byte
    hash = Math.imul(hash, 16777619)
  }
  const index = ((hash % PARTICIPANT_COLORS.length) + PARTICIPANT_COLORS.length) % PARTICIPANT_COLORS.length
  return PARTICIPANT_COLORS[index] ?? PARTICIPANT_COLORS[0] ?? "#2563EB"
}

/** STOMP bodies are strings; objects are serialized as JSON document content. */
export function serializeRealtimeContent(content: unknown): string {
  if (typeof content === "string") return content
  try {
    return JSON.stringify(content) ?? ""
  } catch {
    return String(content)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseBody(body: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(body)
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

function parseTimestamp(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string") {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return Date.now()
}

function parseFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function parseEmail(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function publish(client: Client, destination: string, payload: unknown): void {
  if (!client.connected) return
  try {
    client.publish({ destination, body: JSON.stringify(payload) })
  } catch {
    // Collaboration messages are best-effort and must never break the editor.
  }
}

export function useDiagramRealtime(options: UseDiagramRealtimeOptions): UseDiagramRealtimeResult {
  const { diagramId, enabled, shareToken, onRemoteUpdate } = options
  const canSendActivity = options.canSendActivity ?? true
  const canSendUpdates = options.canSendUpdates ?? true

  const participants = useCollabStore((state) => state.participants)
  const cursors = useCollabStore((state) => state.cursors)
  const connectionState = useCollabStore((state) => state.connectionState)

  const clientRef = useRef<Client | null>(null)
  const diagramIdRef = useRef(diagramId)
  const onRemoteUpdateRef = useRef(onRemoteUpdate)
  const canSendActivityRef = useRef(canSendActivity)
  const canSendUpdatesRef = useRef(canSendUpdates)
  const lastCursorSentAtRef = useRef(0)
  const pendingCursorRef = useRef<{ x: number; y: number } | null>(null)
  const cursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  diagramIdRef.current = diagramId
  onRemoteUpdateRef.current = onRemoteUpdate
  canSendActivityRef.current = canSendActivity
  canSendUpdatesRef.current = canSendUpdates

  useEffect(() => {
    lastCursorSentAtRef.current = 0
    pendingCursorRef.current = null

    if (!enabled || !diagramId) {
      useCollabStore.getState().reset()
      return
    }

    let disposed = false
    let reconnectAttempt = 0
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null

    const store = useCollabStore.getState()
    store.reset()
    store.setConnectionState("connecting")

    const wsUrl = resolveWebSocketUrl()
    const connectHeaders: Record<string, string> = {}
    if (shareToken && shareToken.trim()) connectHeaders[SHARE_TOKEN_HEADER] = shareToken.trim()

    const markDisconnected = () => {
      if (disposed) return
      useCollabStore.getState().setConnectionState("disconnected")
      scheduleReconnect()
    }

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer !== null) return
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** reconnectAttempt, RECONNECT_MAX_MS)
      reconnectAttempt += 1
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        if (disposed || client.active) return
        try {
          client.activate()
        } catch {
          scheduleReconnect()
        }
      }, delay)
    }

    const client = new Client({
      webSocketFactory: () => new WebSocket(wsUrl),
      connectHeaders,
      reconnectDelay: 0,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      onConnect: () => {
        if (disposed) return
        reconnectAttempt = 0
        useCollabStore.getState().setConnectionState("connected")

        const topic = `/topic/diagram/${diagramId}`

        client.subscribe(`${topic}/presence`, (message: IMessage) => {
          const data = parseBody(message.body)
          const email = parseEmail(data?.email)
          if (!email || !data) return
          const rawColor = typeof data.color === "string" && data.color ? data.color : getParticipantColor(email)
          if (data.type === "join") {
            useCollabStore.getState().upsertParticipant({ email, color: rawColor })
          } else if (data.type === "leave") {
            const state = useCollabStore.getState()
            state.removeParticipant(email)
            state.removeCursor(email)
          }
        })

        client.subscribe(`${topic}/cursor`, (message: IMessage) => {
          const data = parseBody(message.body)
          const email = parseEmail(data?.email)
          const x = parseFiniteNumber(data?.x)
          const y = parseFiniteNumber(data?.y)
          if (!email || !data || x === null || y === null) return
          const color = getParticipantColor(email)
          const state = useCollabStore.getState()
          state.upsertParticipant({ email, color })
          state.setCursor({ email, color, x, y, timestamp: parseTimestamp(data.timestamp) })
        })

        client.subscribe(`${topic}/update`, (message: IMessage) => {
          const data = parseBody(message.body)
          const email = parseEmail(data?.email)
          if (!email || !data) return
          const version = parseFiniteNumber(data.version) ?? undefined
          useCollabStore.getState().setRemoteSnapshot({
            content: serializeRealtimeContent(data.content ?? null),
            version,
            email,
            timestamp: parseTimestamp(data.timestamp),
          })
          onRemoteUpdateRef.current?.()
        })

        if (canSendActivityRef.current) {
          publish(client, `/app/diagram/${diagramId}/presence.join`, {})
        }
      },
      onWebSocketClose: markDisconnected,
      onWebSocketError: markDisconnected,
      onStompError: markDisconnected,
    })

    clientRef.current = client
    try {
      if (!client.active) client.activate()
    } catch {
      markDisconnected()
    }

    return () => {
      disposed = true
      if (reconnectTimer !== null) clearTimeout(reconnectTimer)
      if (cursorTimerRef.current !== null) {
        clearTimeout(cursorTimerRef.current)
        cursorTimerRef.current = null
      }
      pendingCursorRef.current = null
      if (client.connected && canSendActivityRef.current) {
        publish(client, `/app/diagram/${diagramId}/presence.leave`, {})
      }
      clientRef.current = null
      try {
        void client.deactivate().catch(() => undefined)
      } catch {
        // A socket that failed to open cannot always be deactivated.
      }
      useCollabStore.getState().reset()
    }
  }, [diagramId, enabled, shareToken])

  const sendCursor = useCallback((x: number, y: number) => {
    const id = diagramIdRef.current
    const client = clientRef.current
    if (!canSendActivityRef.current) return
    if (!id || !client?.connected || !Number.isFinite(x) || !Number.isFinite(y)) return

    const now = Date.now()
    const elapsed = now - lastCursorSentAtRef.current
    const position = { x, y }
    if (elapsed >= CURSOR_THROTTLE_MS) {
      lastCursorSentAtRef.current = now
      publish(client, `/app/diagram/${id}/cursor`, position)
      return
    }

    pendingCursorRef.current = position
    if (cursorTimerRef.current !== null) return
    cursorTimerRef.current = setTimeout(() => {
      cursorTimerRef.current = null
      const next = pendingCursorRef.current
      const currentClient = clientRef.current
      const currentId = diagramIdRef.current
      pendingCursorRef.current = null
      if (!canSendActivityRef.current || !next || !currentId || !currentClient?.connected) return
      lastCursorSentAtRef.current = Date.now()
      publish(currentClient, `/app/diagram/${currentId}/cursor`, next)
    }, CURSOR_THROTTLE_MS - elapsed)
  }, [])

  const sendUpdate = useCallback((content: unknown, version?: number) => {
    const id = diagramIdRef.current
    const client = clientRef.current
    if (!canSendUpdatesRef.current) return
    if (!id || !client?.connected) return
    publish(client, `/app/diagram/${id}/update`, {
      content: serializeRealtimeContent(content),
      version: version ?? null,
    })
  }, [])

  return { connectionState, participants, cursors, sendUpdate, sendCursor }
}
