import { mockUser } from "@/data/mock"

export const EDITOR_PREFERENCES_KEY = "diagramlab:preferences"

export interface EditorPreferences {
  showGrid: boolean
  panMode: boolean
  displayName: string
}

export const DEFAULT_EDITOR_PREFERENCES: EditorPreferences = {
  showGrid: true,
  panMode: false,
  displayName: mockUser.name,
}

export function readEditorPreferences(): EditorPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_EDITOR_PREFERENCES }
  try {
    const raw = window.localStorage.getItem(EDITOR_PREFERENCES_KEY)
    if (!raw) return { ...DEFAULT_EDITOR_PREFERENCES }
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== "object" || parsed === null) return { ...DEFAULT_EDITOR_PREFERENCES }
    const value = parsed as Record<string, unknown>
    return {
      showGrid: typeof value.showGrid === "boolean" ? value.showGrid : DEFAULT_EDITOR_PREFERENCES.showGrid,
      panMode: typeof value.panMode === "boolean" ? value.panMode : DEFAULT_EDITOR_PREFERENCES.panMode,
      displayName:
        typeof value.displayName === "string" && value.displayName.trim()
          ? value.displayName
          : DEFAULT_EDITOR_PREFERENCES.displayName,
    }
  } catch {
    return { ...DEFAULT_EDITOR_PREFERENCES }
  }
}

export function writeEditorPreferences(preferences: EditorPreferences): boolean {
  if (typeof window === "undefined") return false
  try {
    window.localStorage.setItem(EDITOR_PREFERENCES_KEY, JSON.stringify(preferences))
    return true
  } catch {
    return false
  }
}
