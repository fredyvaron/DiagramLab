import {
  ArrowRight,
  Boxes,
  Cloud,
  GitBranch,
  LayoutTemplate,
  Network,
  Shapes,
  Sparkles,
  Waypoints,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { DiagramTemplate, DiagramType } from "@/types/diagram"

const TYPE_ICONS: Record<DiagramType, typeof Network> = {
  architecture: Network,
  uml: Boxes,
  concept: Waypoints,
  process: GitBranch,
  database: Shapes,
  infrastructure: Cloud,
}

const TILE_TONES = [
  "from-indigo-500/10 to-violet-500/5 text-indigo-600",
  "from-violet-500/10 to-fuchsia-500/5 text-violet-600",
  "from-sky-500/10 to-indigo-500/5 text-sky-600",
  "from-emerald-500/10 to-teal-500/5 text-emerald-600",
  "from-amber-500/10 to-orange-500/5 text-amber-600",
  "from-rose-500/10 to-pink-500/5 text-rose-600",
] as const

interface TemplateGalleryProps {
  templates: DiagramTemplate[]
  onUse: (template: DiagramTemplate) => void
}

export function TemplateGallery({ templates, onUse }: TemplateGalleryProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {templates.map((template, index) => {
        const Icon = TYPE_ICONS[template.type]
        return (
          <Card key={template.id} className="group flex flex-col p-5 transition-all hover:border-primary/30 hover:shadow-glow">
            <div className="flex items-start justify-between">
              <div
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br",
                  TILE_TONES[index % TILE_TONES.length],
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              {template.popular && (
                <Badge className="gap-1">
                  <Sparkles className="h-3 w-3" /> Popular
                </Badge>
              )}
            </div>

            <h3 className="mt-4 text-sm font-semibold">{template.name}</h3>
            <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
              {template.description}
            </p>

            <div className="mt-4 flex items-center justify-between border-t pt-4">
              <span className="text-[11px] font-medium text-muted-foreground">{template.category}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2 text-xs"
                onClick={() => onUse(template)}
              >
                Usar plantilla <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>
        )
      })}
    </div>
  )
}

export function TemplateIcon({ type, className }: { type: DiagramType; className?: string }) {
  const Icon = TYPE_ICONS[type]
  return <Icon className={cn("h-5 w-5", className)} />
}

export function TemplateEmptyHint() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      <LayoutTemplate className="h-4 w-4" /> No hay plantillas disponibles.
    </div>
  )
}
