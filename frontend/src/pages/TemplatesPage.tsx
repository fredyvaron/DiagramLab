import { useMemo, useState } from "react"

import { cn } from "@/lib/utils"
import { CreateDiagramDialog } from "@/components/dashboard/CreateDiagramDialog"
import { TemplateGallery } from "@/components/dashboard/TemplateGallery"
import { mockTemplates } from "@/data/mock"
import type { DiagramTemplate, DiagramType } from "@/types/diagram"

const CATEGORIES = [
  "Todas",
  "Arquitectura",
  "UML",
  "Conceptual",
  "Negocio",
  "Infraestructura",
] as const

export function TemplatesPage() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Todas")
  const [selected, setSelected] = useState<DiagramTemplate | null>(null)

  const templates = useMemo(
    () =>
      category === "Todas"
        ? mockTemplates
        : mockTemplates.filter((template) => template.category === category),
    [category],
  )

  function handleUse(template: DiagramTemplate) {
    setSelected(template)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Galería de plantillas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Elige un tipo y un nombre para abrir un lienzo vacío listo para tu proyecto.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              category === item
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-white text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {item}
          </button>
        ))}
      </div>

      <TemplateGallery templates={templates} onUse={handleUse} />

      <CreateDiagramDialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
        defaultType={(selected?.type ?? "architecture") as DiagramType}
        defaultName={selected?.name ?? ""}
      />
    </div>
  )
}
