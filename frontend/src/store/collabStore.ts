import { create } from "zustand"

export type ConnectionState = "connecting" | "connected" | "disconnected"

export interface Participant {
  email: string
  color: string
}

export interface CursorEvent {
  email: string
  color: string
  x: number
  y: number
  timestamp: number
}

/** Last content received from another participant, ready to be applied by the editor. */
export interface RemoteSnapshot {
  content: unknown
  version?: number
  email: string
  timestamp: number
  /** Increases on every remote update so consumers can detect repeated content. */
  revision: number
}

export type RemoteSnapshotInput = Omit<RemoteSnapshot, "revision">

interface CollabState {
  participants: Participant[]
  cursors: Record<string, CursorEvent>
  connectionState: ConnectionState
  remoteSnapshot: RemoteSnapshot | null
  setParticipants: (participants: Participant[]) => void
  upsertParticipant: (participant: Participant) => void
  removeParticipant: (email: string) => void
  setCursors: (cursors: Record<string, CursorEvent>) => void
  setCursor: (cursor: CursorEvent) => void
  removeCursor: (email: string) => void
  setConnectionState: (connectionState: ConnectionState) => void
  setRemoteSnapshot: (snapshot: RemoteSnapshotInput) => void
  clearRemoteSnapshot: () => void
  reset: () => void
}

const EMPTY_CURSORS: Record<string, CursorEvent> = {}

export const useCollabStore = create<CollabState>((set) => ({
  participants: [],
  cursors: EMPTY_CURSORS,
  connectionState: "disconnected",
  remoteSnapshot: null,

  setParticipants: (participants) => set({ participants }),
  upsertParticipant: (participant) =>
    set((state) => {
      const exists = state.participants.some((item) => item.email === participant.email)
      return {
        participants: exists
          ? state.participants.map((item) =>
              item.email === participant.email ? { ...item, color: participant.color } : item,
            )
          : [...state.participants, participant],
      }
    }),
  removeParticipant: (email) =>
    set((state) => ({
      participants: state.participants.filter((item) => item.email !== email),
    })),
  setCursors: (cursors) => set({ cursors }),
  setCursor: (cursor) =>
    set((state) => ({ cursors: { ...state.cursors, [cursor.email]: cursor } })),
  removeCursor: (email) =>
    set((state) => {
      if (!(email in state.cursors)) return state
      const cursors = { ...state.cursors }
      delete cursors[email]
      return { cursors }
    }),
  setConnectionState: (connectionState) => set({ connectionState }),
  setRemoteSnapshot: (snapshot) =>
    set((state) => ({
      remoteSnapshot: {
        ...snapshot,
        revision: (state.remoteSnapshot?.revision ?? 0) + 1,
      },
    })),
  clearRemoteSnapshot: () => set({ remoteSnapshot: null }),
  reset: () =>
    set({
      participants: [],
      cursors: EMPTY_CURSORS,
      connectionState: "disconnected",
      remoteSnapshot: null,
    }),
}))
