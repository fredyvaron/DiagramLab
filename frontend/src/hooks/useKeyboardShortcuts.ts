import { useEffect } from "react"
import { useLocation } from "react-router-dom"

import { useCommandPalette } from "@/hooks/useCommandPalette"
import { useDiagramStore } from "@/store/diagramStore"

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

/** Global editor shortcuts. Deletion stays owned by DiagramCanvas. */
export function useKeyboardShortcuts(): void {
  const { pathname } = useLocation()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase()
      const hasModifier = event.metaKey || event.ctrlKey

      if (key === "escape") {
        if (useCommandPalette.getState().open) useCommandPalette.getState().closePalette()
        return
      }

      if (!hasModifier || event.altKey || isEditableTarget(event.target)) return

      if (key === "k") {
        event.preventDefault()
        useCommandPalette.getState().togglePalette()
        return
      }

      if (!pathname.startsWith("/editor/")) return
      const diagram = useDiagramStore.getState()

      if (key === "z") {
        event.preventDefault()
        if (event.shiftKey) diagram.redo()
        else diagram.undo()
        return
      }

      if (key === "y") {
        event.preventDefault()
        diagram.redo()
        return
      }

      if (key === "s") {
        event.preventDefault()
        if (diagram.diagramId) void diagram.save()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [pathname])
}
