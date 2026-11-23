import { useNavigate } from "react-router-dom"
import { ArrowUpRight, Clock3, MoreHorizontal, UsersRound } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { isUuid } from "@/features/diagram/backendMapper"
import { DIAGRAM_TYPE_LABELS, type DiagramProject } from "@/types/diagram"

const ACCENTS = {
  indigo: {
    preview: "from-indigo-50 via-white to-indigo-100/60",
    line: "text-indigo-300",
    node: "border-indigo-200",
    dot: "bg-indigo-500",
  },
  violet: {
    preview: "from-violet-50 via-white to-violet-100/60",
    line: "text-violet-300",
    node: "border-violet-200",
    dot: "bg-violet-500",
  },
  sky: {
    preview: "from-sky-50 via-white to-sky-100/60",
    line: "text-sky-300",
    node: "border-sky-200",
    dot: "bg-sky-500",
  },
  emerald: {
    preview: "from-emerald-50 via-white to-emerald-100/60",
    line: "text-emerald-300",
    node: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  amber: {
    preview: "from-amber-50 via-white to-amber-100/60",
    line: "text-amber-300",
    node: "border-amber-200",
    dot: "bg-amber-500",
  },
} as const

function DiagramPreview({ accent }: { accent: DiagramProject["accent"] }) {
  const tone = ACCENTS[accent]
  return (
    <div className={cn("relative h-32 overflow-hidden bg-gradient-to-br", tone.preview)}>
      <svg
        viewBox="0 0 320 128"
        fill="none"
        preserveAspectRatio="none"
        className={cn("absolute inset-0 h-full w-full", tone.line)}
      >
        <path d="M74 64 H120 M120 64 V40 H188 M120 64 V92 H188 M188 40 H250" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="120" cy="64" r="3" fill="currentColor" />
      </svg>
      <div className={cn("absolute left-[8%] top-[37%] h-12 w-16 rounded-md border bg-white/95 shadow-sm", tone.node)} />
      <div className={cn("absolute left-[37%] top-[16%] h-12 w-20 rounded-md border bg-white/95 shadow-sm", tone.node)} />
      <div className={cn("absolute left-[37%] top-[62%] h-12 w-20 rounded-md border bg-white/95 shadow-sm", tone.node)} />
      <div className={cn("absolute right-[6%] top-[16%] h-12 w-16 rounded-md border bg-white/95 shadow-sm", tone.node)} />
      <div className={cn("absolute right-[13%] top-[46%] h-2.5 w-2.5 rounded-full ring-4 ring-white/70", tone.dot)} />
    </div>
  )
}

interface RecentProjectsProps {
  projects: DiagramProject[]
  onCreateInProject?: (projectId: string) => void
}

export function RecentProjects({ projects, onCreateInProject }: RecentProjectsProps) {
  const navigate = useNavigate()

  function openProject(project: DiagramProject) {
    if (isUuid(project.id) && onCreateInProject) {
      onCreateInProject(project.id)
      return
    }
    navigate(`/editor/${project.id}`)
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {projects.map((project) => (
        <Card
          key={project.id}
          role="button"
          tabIndex={0}
          onClick={() => openProject(project)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault()
              openProject(project)
            }
          }}
          className="group cursor-pointer overflow-hidden transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <DiagramPreview accent={project.accent} />
          <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold">{project.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {project.description}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 opacity-60"
                aria-label="Más opciones"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontal />
              </Button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <Badge variant="secondary">{DIAGRAM_TYPE_LABELS[project.type]}</Badge>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>

            <div className="mt-3 flex items-center gap-3 border-t pt-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock3 className="h-3 w-3" /> {project.updatedAt}
              </span>
              <span className="flex items-center gap-1">
                <UsersRound className="h-3 w-3" /> {project.collaborators}
              </span>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
