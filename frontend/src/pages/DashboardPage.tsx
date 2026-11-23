import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowRight, Clock3, FolderOpen, FolderPlus, Plus, Sparkles } from "lucide-react"

import { apiErrorMessage, listProjects, type ProjectResponse } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { CreateDiagramDialog } from "@/components/dashboard/CreateDiagramDialog"
import { CreateProjectDialog } from "@/components/dashboard/CreateProjectDialog"
import { RecentProjects } from "@/components/dashboard/RecentProjects"
import { StatCards } from "@/components/dashboard/StatCards"
import { TemplateGallery } from "@/components/dashboard/TemplateGallery"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { mockProjects, mockTemplates, mockUser } from "@/data/mock"
import { readRecentDiagrams } from "@/features/diagram/recentDiagrams"
import { useAuthStore } from "@/store/authStore"
import { DIAGRAM_TYPE_LABELS, type DiagramProject, type DiagramTemplate, type DiagramType } from "@/types/diagram"

const ACCENTS: DiagramProject["accent"][] = ["indigo", "violet", "sky", "emerald", "amber"]

function ProjectSkeletons() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index} className="overflow-hidden">
          <Skeleton className="h-32 w-full rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-4" />
            </div>
            <Skeleton className="h-3 w-1/2" />
          </div>
        </Card>
      ))}
    </div>
  )
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [createOpen, setCreateOpen] = useState(false)
  const [projectOpen, setProjectOpen] = useState(false)
  const [presetType, setPresetType] = useState<DiagramType>("architecture")
  const [presetName, setPresetName] = useState("")
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>()
  const [projects, setProjects] = useState<DiagramProject[]>(mockProjects)
  const [loadingProjects, setLoadingProjects] = useState(false)
  const [apiError, setApiError] = useState("")
  const credentials = useAuthStore((state) => state.credentials)
  const status = useAuthStore((state) => state.status)
  const openLogin = useAuthStore((state) => state.openLogin)
  const recentDiagrams = useMemo(() => readRecentDiagrams(), [])

  useEffect(() => {
    if (searchParams.get("create") === "true") {
      setCreateOpen(true)
      searchParams.delete("create")
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const loadProjects = useCallback(async () => {
    if (status !== "authenticated" || !credentials) {
      setProjects(mockProjects)
      setApiError("")
      setLoadingProjects(false)
      return
    }
    setLoadingProjects(true)
    try {
      const response = await listProjects(credentials)
      setProjects(
        response.map((project: ProjectResponse, index) => ({
          id: project.id,
          name: project.name,
          type: recentDiagrams.find((item) => item.projectId === project.id)?.type ?? "architecture",
          description: project.description ?? "Proyecto guardado en la API.",
          updatedAt: new Date(project.updatedAt).toLocaleString("es", {
            dateStyle: "medium",
            timeStyle: "short",
          }),
          owner: project.ownerEmail,
          collaborators: 1,
          accent: ACCENTS[index % ACCENTS.length],
        })),
      )
      setApiError("")
    } catch (error) {
      setProjects(mockProjects)
      setApiError(apiErrorMessage(error))
    } finally {
      setLoadingProjects(false)
    }
  }, [credentials, status, recentDiagrams])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  function openCreate(type: DiagramType = "architecture", name = "") {
    setPresetType(type)
    setPresetName(name)
    setCreateOpen(true)
  }

  function handleTemplate(template: DiagramTemplate) {
    openCreate(template.type, template.name)
  }

  function handleNewProject() {
    if (!credentials) {
      openLogin()
      return
    }
    setProjectOpen(true)
  }

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-card via-card to-primary/5 p-6 shadow-soft sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-200/30 blur-3xl dark:bg-violet-500/10" />
        <div className="pointer-events-none absolute bottom-0 right-24 h-32 w-32 rounded-full bg-indigo-200/30 blur-2xl dark:bg-indigo-500/10" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" /> Workspace de {mockUser.name.split(" ")[0]}
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Convierte tus ideas en diagramas claros.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Diseña arquitecturas, modelos UML, mapas conceptuales e infraestructura cloud en un
              solo lugar. Cada diagrama nuevo abre un lienzo vacío; las plantillas solo
              preconfiguran el tipo y el nombre.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button onClick={() => openCreate()} size="lg" className="shadow-glow">
                <Plus /> Nuevo diagrama
              </Button>
              <Button variant="outline" size="lg" onClick={handleNewProject}>
                <FolderPlus /> Nuevo proyecto
              </Button>
              <Button variant="ghost" size="lg" asChild>
                <Link to="/templates">
                  Explorar plantillas <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>

          <div className="hidden w-64 shrink-0 lg:block">
            <div className="relative rounded-xl border bg-card/90 p-4 shadow-soft backdrop-blur">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" /> Actividad reciente
              </div>
              <div className="mt-4 space-y-3">
                {recentDiagrams.slice(0, 3).map((diagram) => (
                  <Link
                    key={diagram.id}
                    to={`/editor/${diagram.id}`}
                    className="flex items-center justify-between gap-3 rounded-md hover:text-primary"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{diagram.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {DIAGRAM_TYPE_LABELS[diagram.type]}
                      </p>
                    </div>
                    <span className="h-2 w-2 shrink-0 rounded-full bg-primary/50" />
                  </Link>
                ))}
                {recentDiagrams.length === 0 &&
                  mockProjects.slice(0, 3).map((project) => (
                    <div key={project.id} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{project.name}</p>
                        <p className="text-[11px] text-muted-foreground">{project.updatedAt}</p>
                      </div>
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary/50" />
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <StatCards />

      {apiError && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          No se pudieron cargar los proyectos de la API: {apiError} Se muestran datos de ejemplo.
        </div>
      )}

      <section className="space-y-4" aria-busy={loadingProjects}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Proyectos recientes</h2>
            <p className="text-sm text-muted-foreground">Retoma donde lo dejaste.</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="sm" onClick={handleNewProject}>
              <FolderPlus /> Nuevo proyecto
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/diagrams">
                Ver todos <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
        {loadingProjects ? (
          <ProjectSkeletons />
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <FolderOpen className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold">Todavía no tienes proyectos</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              Crea tu primer proyecto para organizar tus diagramas o empieza desde una plantilla.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button onClick={handleNewProject}>
                <FolderPlus /> Nuevo proyecto
              </Button>
              <Button variant="outline" asChild>
                <Link to="/templates">Explorar plantillas</Link>
              </Button>
            </div>
          </div>
        ) : (
          <RecentProjects
            projects={projects}
            onCreateInProject={(projectId) => {
              setSelectedProjectId(projectId)
              openCreate()
            }}
          />
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Plantillas destacadas</h2>
            <p className="text-sm text-muted-foreground">Un punto de partida para cada idea.</p>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/templates">
              Ver galería <ArrowRight />
            </Link>
          </Button>
        </div>
        <TemplateGallery templates={mockTemplates.slice(0, 3)} onUse={handleTemplate} />
      </section>

      <CreateDiagramDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultType={presetType}
        defaultName={presetName}
        projects={projects}
        defaultProjectId={selectedProjectId}
      />
      <CreateProjectDialog
        open={projectOpen}
        onOpenChange={setProjectOpen}
        onCreated={(project) => {
          setSelectedProjectId(project.id)
          void loadProjects()
        }}
      />
    </div>
  )
}
