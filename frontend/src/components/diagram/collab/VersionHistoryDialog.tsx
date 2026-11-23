import { useCallback, useEffect, useState } from "react"
import { History, RotateCcw } from "lucide-react"

import {
  NO_OP_CREDENTIALS,
  listVersions,
  restoreVersion,
  type DiagramVersionSummaryResponse,
} from "@/lib/api/collaboration"
import { apiErrorMessage } from "@/lib/api/client"
import type { DiagramResponse } from "@/lib/api/types"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export interface VersionHistoryDialogProps {
  diagramId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onRestored?: (diagram: DiagramResponse) => void
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(date)
}

export function VersionHistoryDialog({
  diagramId,
  open,
  onOpenChange,
  onRestored,
}: VersionHistoryDialogProps) {
  const [versions, setVersions] = useState<DiagramVersionSummaryResponse[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [pendingRestore, setPendingRestore] = useState<DiagramVersionSummaryResponse | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setVersions(await listVersions(NO_OP_CREDENTIALS, diagramId))
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }, [diagramId])

  useEffect(() => {
    if (!open) return
    void load()
  }, [open, load])

  async function handleRestore() {
    if (!pendingRestore) return
    setError("")
    try {
      const restored = await restoreVersion(NO_OP_CREDENTIALS, diagramId, pendingRestore.id)
      setPendingRestore(null)
      onOpenChange(false)
      onRestored?.(restored)
    } catch (cause) {
      setError(apiErrorMessage(cause))
      setPendingRestore(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Historial de versiones</DialogTitle>
          <DialogDescription>
            Restaurar una versión guarda antes una copia del estado actual.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[50vh] overflow-y-auto" role="list" aria-label="Versiones guardadas">
          {error && (
            <p role="alert" className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          {loading ? (
            <p className="py-6 text-center text-xs text-muted-foreground" role="status">
              Cargando versiones...
            </p>
          ) : versions.length === 0 ? (
            <div className="flex flex-col items-center gap-1 py-8 text-center text-muted-foreground">
              <History className="h-7 w-7 opacity-60" aria-hidden="true" />
              <p className="text-sm font-medium">Todavía no hay versiones guardadas</p>
              <p className="text-xs">Se crearán automáticamente al guardar cambios.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {versions.map((version) => (
                <li
                  key={version.id}
                  role="listitem"
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Versión {version.versionNumber}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {version.name?.trim() || "Sin nombre"} · {formatDate(version.createdAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => setPendingRestore(version)}
                    aria-label={`Restaurar versión ${version.versionNumber}`}
                  >
                    <RotateCcw /> Restaurar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ConfirmDialog
          open={pendingRestore !== null}
          onOpenChange={(next) => {
            if (!next) setPendingRestore(null)
          }}
          title="Restaurar versión"
          description="Se reemplazará el contenido actual del diagrama con esta versión."
          confirmLabel="Restaurar"
          onConfirm={() => void handleRestore()}
        />
      </DialogContent>
    </Dialog>
  )
}
