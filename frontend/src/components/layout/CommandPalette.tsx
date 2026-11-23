import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, Clock3, FolderOpen, LayoutDashboard, LayoutTemplate, LifeBuoy, Settings, UsersRound } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { readRecentDiagrams, type RecentDiagram } from "@/features/diagram/recentDiagrams"
import { useCommandPalette } from "@/hooks/useCommandPalette"
import { cn } from "@/lib/utils"
import { DIAGRAM_TYPE_LABELS } from "@/types/diagram"

interface CommandItem {
  id: string
  label: string
  description: string
  path: string
  icon: LucideIcon
}

interface CommandGroup {
  id: string
  title: string
  items: CommandItem[]
}

const NAV_ITEMS: CommandItem[] = [
  { id: "nav-dashboard", label: "Dashboard", description: "Inicio del workspace", path: "/dashboard", icon: LayoutDashboard },
  { id: "nav-diagrams", label: "Mis diagramas", description: "Tus diagramas guardados", path: "/diagrams", icon: FolderOpen },
  { id: "nav-templates", label: "Plantillas", description: "Puntos de partida", path: "/templates", icon: LayoutTemplate },
  { id: "nav-team", label: "Equipo", description: "Colaboradores", path: "/team", icon: UsersRound },
  { id: "nav-settings", label: "Configuración", description: "Preferencias de DiagramLab", path: "/settings", icon: Settings },
  { id: "nav-support", label: "Soporte", description: "Ayuda y contacto", path: "/support", icon: LifeBuoy },
]

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function isSubsequence(haystack: string, needle: string): boolean {
  let position = 0
  for (const character of haystack) {
    if (character === needle[position]) position += 1
    if (position === needle.length) return true
  }
  return false
}

function rankItem(item: CommandItem, needle: string): number | null {
  if (!needle) return 0
  const label = normalize(item.label)
  const description = normalize(item.description)
  if (label === needle) return 0
  if (label.startsWith(needle)) return 1
  if (label.includes(needle)) return 2
  if (description.includes(needle)) return 3
  if (isSubsequence(label, needle)) return 4
  return isSubsequence(description, needle) ? 5 : null
}

function toRecentItems(diagrams: RecentDiagram[]): CommandItem[] {
  return diagrams.map((diagram) => {
    const params = new URLSearchParams({ name: diagram.name, type: diagram.type })
    return {
      id: `recent-${diagram.id}`,
      label: diagram.name,
      description: DIAGRAM_TYPE_LABELS[diagram.type] ?? "Diagrama guardado",
      path: `/editor/${diagram.id}?${params.toString()}`,
      icon: Clock3,
    }
  })
}

export function CommandPalette() {
  const open = useCommandPalette((state) => state.open)
  const closePalette = useCommandPalette((state) => state.closePalette)
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [recent, setRecent] = useState<RecentDiagram[]>([])

  useEffect(() => {
    if (!open) return
    setQuery("")
    setActiveIndex(0)
    setRecent(readRecentDiagrams())
  }, [open])

  const groups = useMemo<CommandGroup[]>(() => {
    const needle = normalize(query.trim())
    const source: CommandGroup[] = [
      { id: "navigate", title: "Ir a", items: NAV_ITEMS },
      { id: "recent", title: "Recientes", items: toRecentItems(recent) },
    ]
    return source
      .map((group) => ({
        ...group,
        items: group.items
          .map((item) => ({ item, rank: rankItem(item, needle) }))
          .filter((entry): entry is { item: CommandItem; rank: number } => entry.rank !== null)
          .sort((left, right) => left.rank - right.rank)
          .map((entry) => entry.item),
      }))
      .filter((group) => group.items.length > 0)
  }, [query, recent])

  const flatItems = useMemo(() => groups.flatMap((group) => group.items), [groups])
  const activeItem = flatItems[Math.min(activeIndex, Math.max(flatItems.length - 1, 0))]

  useEffect(() => {
    setActiveIndex(0)
  }, [query, recent])

  function select(item: CommandItem) {
    closePalette()
    navigate(item.path)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (flatItems.length > 0) setActiveIndex((index) => (index + 1) % flatItems.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      if (flatItems.length > 0) {
        setActiveIndex((index) => (index - 1 + flatItems.length) % flatItems.length)
      }
    } else if (event.key === "Enter") {
      event.preventDefault()
      if (activeItem) select(activeItem)
    } else if (event.key === "Escape") {
      event.preventDefault()
      closePalette()
    }
  }

  let optionIndex = -1

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) closePalette() }}>
      <DialogContent
        aria-describedby={undefined}
        className="top-[16%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Paleta de comandos</DialogTitle>
        <DialogDescription className="sr-only">
          Busca una sección o un diagrama reciente y pulsa Enter para abrirlo.
        </DialogDescription>

        <div className="flex items-center gap-3 border-b px-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Buscar
          </span>
          <Input
            autoFocus
            role="combobox"
            aria-label="Buscar comandos y diagramas"
            aria-expanded
            aria-autocomplete="list"
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeItem ? `command-palette-option-${flatItems.indexOf(activeItem)}` : undefined}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escribe un comando o el nombre de un diagrama..."
            className="h-14 flex-1 border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <kbd className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">Esc</kbd>
        </div>

        <div
          id="command-palette-listbox"
          role="listbox"
          aria-label="Resultados de la búsqueda"
          className="scrollbar-thin max-h-[min(22rem,55vh)] overflow-y-auto p-2"
        >
          {flatItems.length === 0 && (
            <p role="status" className="px-3 py-10 text-center text-sm text-muted-foreground">
              No hay resultados para «{query.trim()}».
            </p>
          )}
          {groups.map((group) => (
            <div key={group.id} role="group" aria-label={group.title} className="mb-1 last:mb-0">
              <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </p>
              {group.items.map((item) => {
                optionIndex += 1
                const index = optionIndex
                const Icon = item.icon
                const isActive = index === Math.min(activeIndex, Math.max(flatItems.length - 1, 0))
                return (
                  <button
                    key={item.id}
                    id={`command-palette-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    tabIndex={-1}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(item)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                      isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                    </span>
                    {isActive && <ArrowRight className="h-4 w-4 shrink-0 text-primary" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4 border-t bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑ ↓ navegar</span>
          <span>↵ abrir</span>
          <span>Esc cerrar</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
