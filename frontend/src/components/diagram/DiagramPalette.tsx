import { useMemo, useState } from "react"
import { useReactFlow } from "@xyflow/react"
import { GripVertical, Search } from "lucide-react"

import { AccordionPalette } from "@/components/diagram/AccordionPalette"
import { CloudPalette } from "@/components/diagram/CloudPalette"
import { LEGACY_NODE_MIME } from "@/features/diagram/cloud/dnd"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { getNodeDefinition, getRelationsForEngine } from "@/features/diagram/catalog"
import {
  findFreeCenterPosition,
  getPaletteCategoriesForEngine,
  type PaletteCategory,
  type PaletteItem,
} from "@/features/diagram/palette"
import type { DiagramNodeKind } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

function LegacyDiagramPalette() {
  const [query, setQuery] = useState("")
  const engine = useDiagramStore((state) => state.engine)
  const addNode = useDiagramStore((state) => state.addNode)
  const { screenToFlowPosition } = useReactFlow()

  const relations = useMemo(() => getRelationsForEngine(engine), [engine])
  const categories = useMemo<PaletteCategory[]>(() => {
    const nodeCategories = getPaletteCategoriesForEngine(engine)
    if (relations.length === 0) return nodeCategories
    return [
      ...nodeCategories,
      {
        id: `${engine.toLowerCase()}:relations`,
        name: "Relaciones",
        items: relations.map<PaletteItem>((relation) => ({
          id: relation.kind,
          label: relation.label,
          description: relation.description,
          keywords: [relation.kind, relation.label, relation.description],
        })),
      },
    ]
  }, [engine, relations])

  function addAtCenter(kind: DiagramNodeKind) {
    const canvas = document.querySelector<HTMLElement>("[data-diagram-canvas]")
    const rect = canvas?.getBoundingClientRect()
    const point = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const occupied = useDiagramStore.getState().history.present.nodes
    addNode(kind, findFreeCenterPosition(screenToFlowPosition(point), occupied))
  }

  function renderItem(item: PaletteItem, categoryId: string) {
    if (categoryId.endsWith(":relations")) {
      const relation = relations.find((entry) => entry.kind === item.id)
      if (!relation) return null
      return (
        <div className="rounded-lg border bg-slate-50/60 px-2.5 py-2">
          <div className="flex items-center gap-2">
            <svg width="32" height="8" aria-hidden>
              <line
                x1="0"
                y1="4"
                x2="32"
                y2="4"
                stroke={relation.stroke}
                strokeWidth={relation.strokeWidth}
                strokeDasharray={relation.dashArray}
              />
            </svg>
            <span className="text-[11px] font-semibold">{relation.label}</span>
          </div>
          <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
            {relation.description}
          </p>
        </div>
      )
    }

    const definition = getNodeDefinition(item.id as DiagramNodeKind)
    const Icon = definition.icon
    return (
      <button
        type="button"
        draggable
        onDragStart={(event) => {
          event.dataTransfer.setData(LEGACY_NODE_MIME, definition.kind)
          event.dataTransfer.effectAllowed = "copy"
        }}
        onClick={() => addAtCenter(definition.kind)}
        className="group flex w-full items-center gap-2.5 rounded-lg border border-transparent px-2 py-2 text-left transition-colors hover:border-slate-200 hover:bg-muted/70"
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            definition.tone === "indigo" && "bg-indigo-50 text-indigo-600",
            definition.tone === "violet" && "bg-violet-50 text-violet-600",
            definition.tone === "sky" && "bg-sky-50 text-sky-600",
            definition.tone === "emerald" && "bg-emerald-50 text-emerald-600",
            definition.tone === "amber" && "bg-amber-50 text-amber-600",
            definition.tone === "slate" && "bg-slate-100 text-slate-600",
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold">{definition.label}</span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {definition.description}
          </span>
        </span>
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-muted-foreground" />
      </button>
    )
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-r bg-white md:w-64">
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Paleta</h2>
        <p className="text-xs text-muted-foreground">Arrastra al lienzo o haz clic.</p>
      </div>

      <div className="px-3 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar nodo o relación..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <AccordionPalette
          categories={categories}
          query={query}
          renderItem={renderItem}
        />
      </div>
    </aside>
  )
}

export function DiagramPalette() {
  const engine = useDiagramStore((state) => state.engine)
  return engine === "CLOUD_INFRASTRUCTURE" ? <CloudPalette /> : <LegacyDiagramPalette />
}
