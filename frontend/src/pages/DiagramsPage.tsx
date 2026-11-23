import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowUpRight, Plus, Search } from "lucide-react"

import { apiErrorMessage, listDiagrams, listProjects, type ProjectResponse } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CreateDiagramDialog } from "@/components/dashboard/CreateDiagramDialog"
import { RecentProjects } from "@/components/dashboard/RecentProjects"
import { TemplateEmptyHint } from "@/components/dashboard/TemplateGallery"
import { mockProjects } from "@/data/mock"
import { toLegacyDiagramType } from "@/features/diagram/backendMapper"
import { readRecentDiagrams } from "@/features/diagram/recentDiagrams"
import { useAuthStore } from "@/store/authStore"
import { DIAGRAM_TYPE_LABELS, type DiagramProject, type DiagramType } from "@/types/diagram"

interface SavedDiagram {
  id: string
  name: string
  type: DiagramType
  projectName: string
  updatedAt: string
}

const ACCENTS: DiagramProject["accent"][] = ["indigo", "violet", "sky", "emerald", "amber"]

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })
  } catch {
    return value
  }
}

export function DiagramsPage() {
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [projectId, setProjectId] = useState(searchParams.get("projectId") ?? "")
  const [projects, setProjects] = useState<ProjectResponse[]>([])
  const [diagrams, setDiagrams] = useState<SavedDiagram[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const credentials = useAuthStore((state) => state.credentials)

  useEffect(() => {
    if (!credentials) {
      setProjects([])
      setDiagrams(
        readRecentDiagrams().map((item) => ({
          id: item.id,
          name: item.name,
          type: item.type,
          projectName: item.projectName ?? "Guardado local",
          updatedAt: item.updatedAt,
        })),
      )
      setError("")
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    async function load() {
      try {
        const response = await listProjects(credentials!)
        const selected = projectId ? response.filter((item) => item.id === projectId) : response
        const loaded = await Promise.all(
          selected.map(async (project) => ({
            project,
            diagrams: await listDiagrams(credentials!, project.id),
          })),
        )
        if (!active) return
        setProjects(response)
        setDiagrams(
          loaded.flatMap(({ project, diagrams: items }) =>
            items.map((item) => ({
              id: item.id,
              name: item.name,
              type: toLegacyDiagramType(item.type),
              projectName: project.name,
              updatedAt: formatDate(item.updatedAt),
            })),
          ),
        )
        setError("")
      } catch (cause) {
        if (active) setError(apiErrorMessage(cause))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [credentials, projectId, reloadKey])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return diagrams
    return diagrams.filter(
      (diagram) =>
        diagram.name.toLowerCase().includes(normalized) ||
        diagram.projectName.toLowerCase().includes(normalized),
    )
  }, [diagrams, query])

  const projectOptions = useMemo<DiagramProject[]>(() => {
    if (!credentials) return mockProjects
    return projects.map((project, index) => ({
      id: project.id,
      name: project.name,
      type: "architecture",
      description: project.description ?? "Proyecto guardado en la API.",
      updatedAt: formatDate(project.updatedAt),
      owner: project.ownerEmail,
      collaborators: 1,
      accent: ACCENTS[index % ACCENTS.length],
    }))
  }, [credentials, projects])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mis diagramas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {loading
              ? "Cargando diagramas guardados..."
              : `${diagrams.length} diagramas en tu espacio de trabajo.`}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0">
          <Plus /> Nuevo diagrama
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrar por nombre o proyecto..."
            className="pl-9"
          />
        </div>
        {credentials && projects.length > 0 && (
          <select
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            aria-label="Filtrar por proyecto"
            className="h-10 rounded-md border border-input bg-white px-3 text-sm"
          >
            <option value="">Todos los proyectos</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <span className="flex-1">No se pudieron cargar los diagramas: {error}</span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setReloadKey((key) => key + 1)}>
            Reintentar
          </Button>
        </div>
      )}

      {!error && filtered.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((diagram) => (
            <Link
              key={diagram.id}
              to={`/editor/${diagram.id}?${new URLSearchParams({
                name: diagram.name,
                type: diagram.type,
              }).toString()}`}
              className="group"
            >
              <Card className="h-full p-4 transition-all group-hover:border-primary/40 group-hover:shadow-soft">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{diagram.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {diagram.projectName}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Badge variant="secondary" className="text-[10px]">
                    {DIAGRAM_TYPE_LABELS[diagram.type]}
                  </Badge>
                  <span className="truncate text-[10px] text-muted-foreground">{diagram.updatedAt}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        !error && <TemplateEmptyHint />
      )}

      {!credentials && (
        <section className="space-y-3 border-t pt-6">
          <div>
            <h2 className="text-sm font-semibold">Proyectos de ejemplo</h2>
            <p className="text-xs text-muted-foreground">Inicia sesión para trabajar con la API.</p>
          </div>
          <RecentProjects projects={projectOptions} />
        </section>
      )}

      <CreateDiagramDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projectOptions}
        defaultProjectId={projectId || undefined}
      />
    </div>
  )
}
