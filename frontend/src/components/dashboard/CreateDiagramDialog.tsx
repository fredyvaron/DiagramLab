import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Boxes, Cloud, GitBranch, Network, Shapes, Waypoints } from "lucide-react"

import { cn } from "@/lib/utils"
import { apiErrorMessage, createDiagram, updateDiagram } from "@/lib/api"
import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import { LEGACY_TO_ENGINE } from "@/features/diagram/catalog"
import { toBackendDiagramType, toLegacyDiagramType } from "@/features/diagram/backendMapper"
import { pushRecentDiagram } from "@/features/diagram/recentDiagrams"
import { createEmptyDiagramDocument, stringifyDiagram, storageKey } from "@/features/diagram/serialization"
import { useAuthStore } from "@/store/authStore"
import { DIAGRAM_TYPE_LABELS, type DiagramProject, type DiagramType } from "@/types/diagram"

const TYPE_OPTIONS: { value: DiagramType; icon: typeof Boxes; hint: string }[] = [
  { value: "architecture", icon: Network, hint: "Servicios y sistemas" },
  { value: "uml", icon: Boxes, hint: "Clases y objetos" },
  { value: "concept", icon: Waypoints, hint: "Ideas y relaciones" },
  { value: "process", icon: GitBranch, hint: "Flujos y decisiones" },
  { value: "database", icon: Shapes, hint: "Entidades y tablas" },
  { value: "infrastructure", icon: Cloud, hint: "AWS, GCP y recursos genéricos" },
]

interface CreateDiagramDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType?: DiagramType
  defaultName?: string
  projects?: DiagramProject[]
  defaultProjectId?: string
}

export function CreateDiagramDialog({
  open,
  onOpenChange,
  defaultType = "architecture",
  defaultName = "",
  projects = [],
  defaultProjectId,
}: CreateDiagramDialogProps) {
  const navigate = useNavigate()
  const credentials = useAuthStore((state) => state.credentials)
  const openLogin = useAuthStore((state) => state.openLogin)
  const [name, setName] = useState(defaultName)
  const [type, setType] = useState<DiagramType>(defaultType)
  const [description, setDescription] = useState("")
  const [projectId, setProjectId] = useState(defaultProjectId ?? projects[0]?.id ?? "")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setName(defaultName)
      setType(defaultType)
      setDescription("")
      setProjectId(defaultProjectId ?? projects[0]?.id ?? "")
      setError("")
    }
  }, [open, defaultName, defaultType, defaultProjectId, projects])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError("Escribe un nombre para el diagrama.")
      return
    }
    if (credentials && !projectId) {
      setError("Selecciona un proyecto para guardar el diagrama en la API.")
      return
    }

    const engine = LEGACY_TO_ENGINE[type]
    const metadata = engine === "DATABASE_ERD" ? { erdEngine: "POSTGRESQL" as const } : undefined
    setBusy(true)
    setError("")
    let diagramId = ""

    try {
      if (credentials) {
        const clientId = crypto.randomUUID()
        const document = createEmptyDiagramDocument(clientId, engine, trimmed, metadata)
        const created = await createDiagram(credentials, {
          name: trimmed,
          type: toBackendDiagramType(engine),
          projectId,
          content: stringifyDiagram(document),
          schemaVersion: document.schemaVersion,
        })
        const canonical = {
          ...document,
          id: created.id,
          name: created.name,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
          savedAt: created.updatedAt,
        }
        try {
          await updateDiagram(credentials, created.id, {
            name: created.name,
            type: created.type,
            content: stringifyDiagram(canonical),
            schemaVersion: created.schemaVersion,
          })
        } catch {
          // The first editor save reconciles the document id with the backend id.
        }
        diagramId = created.id
        pushRecentDiagram({
          id: created.id,
          name: created.name,
          type: toLegacyDiagramType(engine),
          projectId: created.projectId,
          updatedAt: created.updatedAt,
        })
      } else {
        const localId = `local-${crypto.randomUUID()}`
        const document = createEmptyDiagramDocument(localId, engine, trimmed, metadata)
        window.localStorage.setItem(storageKey(localId), stringifyDiagram(document))
        diagramId = localId
        pushRecentDiagram({
          id: localId,
          name: trimmed,
          type,
          updatedAt: document.savedAt,
        })
      }

      const params = new URLSearchParams({ type, name: trimmed })
      if (description.trim()) params.set("description", description.trim())
      onOpenChange(false)
      navigate(`/editor/${diagramId}?${params.toString()}`)
    } catch (cause) {
      setError(apiErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Crear un diagrama</DialogTitle>
          <DialogDescription>
            El lienzo se abre vacío. Las plantillas se cargan solo desde la galería.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {credentials && projects.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="diagram-project">Proyecto</Label>
              <select
                id="diagram-project"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                required
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!credentials && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-slate-50 px-3 py-2 text-xs text-muted-foreground">
              <span>Guardado local en este navegador. Inicia sesión para usar la API.</span>
              <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={openLogin}>
                Iniciar sesión
              </Button>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="diagram-name">Nombre del diagrama</Label>
            <Input
              id="diagram-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError("")
              }}
              placeholder="Ej. Arquitectura de checkout"
              autoFocus
              aria-invalid={Boolean(error)}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          <div className="space-y-2">
            <Label>Tipo de diagrama</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TYPE_OPTIONS.map(({ value, icon: Icon, hint }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setType(value)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all",
                    type === value
                      ? "border-primary/50 bg-primary/5 ring-2 ring-primary/15"
                      : "hover:border-primary/30 hover:bg-muted/50",
                  )}
                >
                  <Icon
                    className={cn("h-5 w-5", type === value ? "text-primary" : "text-muted-foreground")}
                  />
                  <span className="text-xs font-semibold">{DIAGRAM_TYPE_LABELS[value]}</span>
                  <span className="text-[11px] leading-tight text-muted-foreground">{hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="diagram-description">Descripción (opcional)</Label>
            <Textarea
              id="diagram-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="¿Qué quieres representar?"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Creando..." : "Crear diagrama"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
