import { useCallback, useEffect, useState } from "react"
import { Check, Clipboard, Link2, Trash2 } from "lucide-react"

import {
  NO_OP_CREDENTIALS,
  buildShareUrl,
  createShare,
  deleteShare,
  listShares,
  type ShareResponse,
  type ShareRole,
} from "@/lib/api/collaboration"
import { apiErrorMessage } from "@/lib/api/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

const ROLES: { value: ShareRole; label: string; hint: string }[] = [
  { value: "VIEWER", label: "Solo lectura", hint: "Puede ver el diagrama" },
  { value: "COMMENTER", label: "Comentarista", hint: "Puede comentar" },
  { value: "EDITOR", label: "Editor", hint: "Puede editar" },
]

function formatExpiry(value: string | null): string {
  if (!value) return "Sin caducidad"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(date)
}

export interface ShareDialogProps {
  diagramId: string
  diagramName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShareDialog({ diagramId, diagramName, open, onOpenChange }: ShareDialogProps) {
  const [shares, setShares] = useState<ShareResponse[]>([])
  const [role, setRole] = useState<ShareRole>("VIEWER")
  const [expiry, setExpiry] = useState("")
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [pendingRevoke, setPendingRevoke] = useState<ShareResponse | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setShares(await listShares(NO_OP_CREDENTIALS, diagramId))
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }, [diagramId])

  useEffect(() => {
    if (!open) return
    setRole("VIEWER")
    setExpiry("")
    setCopiedId(null)
    void load()
  }, [open, load])

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setError("")

    let expiresAt: string | null = null
    if (expiry.trim()) {
      const date = new Date(expiry)
      if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
        setError("Selecciona una fecha de caducidad futura.")
        return
      }
      expiresAt = date.toISOString()
    }

    setCreating(true)
    try {
      const created = await createShare(NO_OP_CREDENTIALS, diagramId, role, expiresAt)
      setShares((current) => [created, ...current])
      setExpiry("")
      await copyLink(created)
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setCreating(false)
    }
  }

  async function copyLink(share: ShareResponse) {
    const link = buildShareUrl(share)
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link)
      } else if (typeof document !== "undefined") {
        const helper = document.createElement("textarea")
        helper.value = link
        helper.setAttribute("readonly", "")
        helper.style.position = "fixed"
        helper.style.opacity = "0"
        document.body.appendChild(helper)
        helper.select()
        const copied = document.execCommand("copy")
        document.body.removeChild(helper)
        if (!copied) throw new Error("Copia no disponible")
      } else {
        throw new Error("Copia no disponible")
      }
      setCopiedId(share.id)
    } catch {
      setError("No se pudo copiar el enlace. Selecciónalo y cópialo manualmente.")
    }
  }

  async function handleRevoke() {
    if (!pendingRevoke) return
    setError("")
    try {
      await deleteShare(NO_OP_CREDENTIALS, diagramId, pendingRevoke.id)
      setShares((current) => current.filter((share) => share.id !== pendingRevoke.id))
      if (copiedId === pendingRevoke.id) setCopiedId(null)
    } catch (cause) {
      setError(apiErrorMessage(cause))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Compartir diagrama</DialogTitle>
          <DialogDescription>
            Crea enlaces con roles para {" "}
            <span className="font-medium text-foreground">{diagramName}</span>. Cualquier persona con el enlace
            podrá abrirlo según el rol asignado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleCreate(event)} className="space-y-3" aria-label="Crear enlace compartido">
          <div className="space-y-2">
            <Label>Permiso</Label>
            <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Rol del enlace">
              {ROLES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRole(item.value)}
                  aria-pressed={role === item.value}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                    role === item.value
                      ? "border-primary/50 bg-primary/5 ring-2 ring-primary/15"
                      : "hover:bg-muted/50",
                  )}
                >
                  <span className="block font-semibold">{item.label}</span>
                  <span className="text-[10px] text-muted-foreground">{item.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="collab-share-expiry">Caducidad (opcional)</Label>
            <Input
              id="collab-share-expiry"
              type="datetime-local"
              value={expiry}
              onChange={(event) => setExpiry(event.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={creating}>
              <Link2 /> {creating ? "Creando..." : "Crear enlace"}
            </Button>
          </div>
        </form>

        <div className="space-y-2 border-t pt-4" role="list" aria-label="Enlaces compartidos">
          <h3 className="text-sm font-semibold">Enlaces activos</h3>
          {loading ? (
            <p className="text-xs text-muted-foreground" role="status">Cargando enlaces...</p>
          ) : shares.length === 0 ? (
            <p className="text-xs text-muted-foreground">Aún no has creado enlaces compartidos.</p>
          ) : (
            shares.map((share) => (
              <div key={share.id} role="listitem" className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{share.role}</Badge>
                    <span className="text-[11px] text-muted-foreground">{formatExpiry(share.expiresAt)}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => void copyLink(share)}
                      aria-label={`Copiar enlace con rol ${share.role}`}
                    >
                      {copiedId === share.id ? <Check /> : <Clipboard />}
                      {copiedId === share.id ? "Copiado" : "Copiar"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                      onClick={() => setPendingRevoke(share)}
                      aria-label={`Revocar enlace con rol ${share.role}`}
                    >
                      <Trash2 /> Revocar
                    </Button>
                  </div>
                </div>
                <Input
                  readOnly
                  aria-label="URL del enlace compartido"
                  className="mt-2 h-8 font-mono text-[11px]"
                  value={buildShareUrl(share)}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </div>
            ))
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>

        <ConfirmDialog
          open={pendingRevoke !== null}
          onOpenChange={(next) => {
            if (!next) setPendingRevoke(null)
          }}
          title="Revocar enlace"
          description="Quien tenga este enlace dejará de poder acceder al diagrama."
          confirmLabel="Revocar"
          onConfirm={() => void handleRevoke()}
        />
      </DialogContent>
    </Dialog>
  )
}
