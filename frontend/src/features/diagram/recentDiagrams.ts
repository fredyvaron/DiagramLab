import type { DiagramType } from "@/types/diagram"

const RECENT_KEY = "diagramlab:recent-diagrams"
const MAX_RECENT = 8

export interface RecentDiagram {
  id: string
  name: string
  type: DiagramType
  projectId?: string
  projectName?: string
  updatedAt: string
}

export function readRecentDiagrams(): RecentDiagram[] {
  if (typeof window === "undefined" || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is RecentDiagram => {
      if (typeof item !== "object" || item === null) return false
      const value = item as Record<string, unknown>
      return (
        typeof value.id === "string" &&
        typeof value.name === "string" &&
        typeof value.type === "string" &&
        typeof value.updatedAt === "string"
      )
    })
  } catch {
    return []
  }
}

export function pushRecentDiagram(diagram: RecentDiagram): RecentDiagram[] {
  const next = [diagram, ...readRecentDiagrams().filter((item) => item.id !== diagram.id)].slice(
    0,
    MAX_RECENT,
  )
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    } catch {
      // Recent items are a convenience, not critical state.
    }
  }
  return next
}
