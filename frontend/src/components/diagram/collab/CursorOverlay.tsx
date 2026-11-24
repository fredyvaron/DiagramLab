import { useViewport } from "@xyflow/react"

import {
  flowToScreen,
  isFreshCursor,
} from "@/features/diagram/collab/cursorCoordinates"
import type { CursorEvent } from "@/store/collabStore"

export interface CursorOverlayProps {
  cursors: Record<string, CursorEvent>
}

export function CursorOverlay({ cursors }: CursorOverlayProps) {
  const viewport = useViewport()

  const activeCursors = Object.values(cursors).filter(
    (cursor) =>
      Number.isFinite(cursor.x) &&
      Number.isFinite(cursor.y) &&
      isFreshCursor(cursor.timestamp),
  )

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      role="presentation"
      aria-label="Cursores de otros participantes"
    >
      {activeCursors.map((cursor) => {
        const screen = flowToScreen(cursor.x, cursor.y, viewport)
        return (
          <div
            key={cursor.email}
            className="absolute left-0 top-0 will-change-transform"
            style={{ transform: `translate(${screen.x}px, ${screen.y}px)` }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              aria-hidden="true"
              className="drop-shadow-sm"
            >
              <path d="M2 1.5 15 9.2 8.8 10.2 5.6 16 2 1.5Z" fill={cursor.color} stroke="white" strokeWidth="1.2" />
            </svg>
            <span
              className="ml-3 inline-block max-w-[180px] truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white shadow"
              style={{ backgroundColor: cursor.color }}
            >
              {cursor.email}
            </span>
          </div>
        )
      })}
    </div>
  )
}
