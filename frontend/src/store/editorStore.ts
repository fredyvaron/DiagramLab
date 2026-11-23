import { create } from "zustand"

import {
  readEditorPreferences,
  writeEditorPreferences,
  type EditorPreferences,
} from "@/hooks/useEditorPreferences"

type EditorTool = "select" | "pan"

interface EditorUiState {
  activeTool: EditorTool
  showGrid: boolean
  displayName: string
  setActiveTool: (tool: EditorTool) => void
  setShowGrid: (showGrid: boolean) => void
  toggleGrid: () => void
  setDisplayName: (displayName: string) => void
  applyPreferences: (preferences: EditorPreferences) => void
}

const initialPreferences = readEditorPreferences()

export const useEditorUiStore = create<EditorUiState>((set, get) => {
  function persist() {
    const { showGrid, activeTool, displayName } = get()
    writeEditorPreferences({ showGrid, panMode: activeTool === "pan", displayName })
  }

  return {
    activeTool: initialPreferences.panMode ? "pan" : "select",
    showGrid: initialPreferences.showGrid,
    displayName: initialPreferences.displayName,
    setActiveTool: (activeTool) => {
      set({ activeTool })
      persist()
    },
    setShowGrid: (showGrid) => {
      set({ showGrid })
      persist()
    },
    toggleGrid: () => {
      set((state) => ({ showGrid: !state.showGrid }))
      persist()
    },
    setDisplayName: (displayName) => {
      set({ displayName })
      persist()
    },
    applyPreferences: (preferences) =>
      set({
        showGrid: preferences.showGrid,
        activeTool: preferences.panMode ? "pan" : "select",
        displayName: preferences.displayName,
      }),
  }
})
