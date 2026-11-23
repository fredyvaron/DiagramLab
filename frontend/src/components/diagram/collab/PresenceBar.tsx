import { cn } from "@/lib/utils"
import type { ConnectionState, Participant } from "@/store/collabStore"

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  connected: "Conectado",
  connecting: "Conectando...",
  disconnected: "Sin conexión",
}

const CONNECTION_DOTS: Record<ConnectionState, string> = {
  connected: "bg-emerald-500",
  connecting: "bg-amber-500",
  disconnected: "bg-slate-400",
}

export interface PresenceBarProps {
  participants: Participant[]
  connectionState: ConnectionState
}

export function PresenceBar({ participants, connectionState }: PresenceBarProps) {
  return (
    <div
      className="flex items-center gap-3"
      role="group"
      aria-label="Participantes y estado de la colaboración"
    >
      <div className="flex -space-x-2" aria-label="Participantes conectados">
        {participants.length === 0 ? (
          <span className="text-xs text-muted-foreground">Solo tú en el diagrama</span>
        ) : (
          participants.map((participant) => {
            const initial = participant.email.trim().charAt(0).toUpperCase() || "?"
            return (
              <span
                key={participant.email}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[11px] font-semibold text-white shadow-sm"
                style={{ backgroundColor: participant.color }}
                title={participant.email}
                aria-label={`Participante ${participant.email}`}
              >
                {initial}
              </span>
            )
          })
        )}
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status" aria-live="polite">
        <span className={cn("h-2 w-2 rounded-full", CONNECTION_DOTS[connectionState])} aria-hidden="true" />
        <span>{CONNECTION_LABELS[connectionState]}</span>
      </div>
    </div>
  )
}
