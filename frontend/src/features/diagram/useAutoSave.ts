import { useEffect } from "react"

import { useDiagramStore } from "@/store/diagramStore"

const DEBOUNCE_MS = 1200

/**
 * Debounces diagram changes so a mouse drag never triggers one request per event.
 * A local cache is written synchronously on page hide to avoid losing pending changes.
 */
export function useAutoSave(): void {
  useEffect(() => {
    let timer: number | undefined
    let inFlight = false
    let pending = false

    function run() {
      if (inFlight) {
        pending = true
        return
      }
      const state = useDiagramStore.getState()
      if (!state.isDirty) return
      inFlight = true
      void state.save().finally(() => {
        inFlight = false
        if (pending) {
          pending = false
          schedule()
        }
      })
    }

    function schedule() {
      window.clearTimeout(timer)
      timer = window.setTimeout(run, DEBOUNCE_MS)
    }

    function handlePageHide() {
      window.clearTimeout(timer)
      useDiagramStore.getState().cacheLocally()
    }

    const unsubscribe = useDiagramStore.subscribe((state, previous) => {
      // Export temporarily clears selection; it must not be treated as an edit.
      if (state.isExporting) return
      if (state.diagramId !== previous.diagramId) {
        window.clearTimeout(timer)
        inFlight = false
        pending = false
        return
      }
      if (!state.isDirty) return
      if (
        state.history.present === previous.history.present &&
        state.name === previous.name &&
        state.erdEngine === previous.erdEngine
      ) {
        return
      }
      schedule()
    })

    window.addEventListener("pagehide", handlePageHide)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("pagehide", handlePageHide)
      unsubscribe()
      useDiagramStore.getState().cacheLocally()
    }
  }, [])
}
