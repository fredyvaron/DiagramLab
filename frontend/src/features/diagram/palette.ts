import { Database, GitBranch, Layers, Network, Server, Shapes, Sparkles } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { getPaletteNodes, type NodeDefinition } from "@/features/diagram/catalog"
import type { DiagramEngineType, DiagramNodeKind } from "@/features/diagram/types"

export interface PaletteItem {
  id: string
  label: string
  description?: string
  keywords: string[]
}

export interface PaletteCategory {
  id: string
  name: string
  icon?: LucideIcon
  items: PaletteItem[]
}

interface OccupiedPosition {
  position: { x: number; y: number }
}

const PLACEMENT_GAP_X = 210
const PLACEMENT_GAP_Y = 130
const PLACEMENT_MIN_GAP_X = 150
const PLACEMENT_MIN_GAP_Y = 95

/**
 * Clicking a palette item inserts at the canvas center. Without this spiral, consecutive
 * clicks stack every new node at the exact same coordinates and hide previous ones.
 */
export function findFreeCenterPosition(
  center: { x: number; y: number },
  occupied: OccupiedPosition[],
): { x: number; y: number } {
  for (let ring = 0; ring < 6; ring += 1) {
    for (let row = -ring; row <= ring; row += 1) {
      for (let col = -ring; col <= ring; col += 1) {
        if (Math.max(Math.abs(row), Math.abs(col)) !== ring) continue
        const candidate = { x: center.x + col * PLACEMENT_GAP_X, y: center.y + row * PLACEMENT_GAP_Y }
        const collides = occupied.some(
          (node) =>
            Math.abs(node.position.x - candidate.x) < PLACEMENT_MIN_GAP_X &&
            Math.abs(node.position.y - candidate.y) < PLACEMENT_MIN_GAP_Y,
        )
        if (!collides) return candidate
      }
    }
  }
  return { x: center.x + occupied.length * PLACEMENT_GAP_X, y: center.y }
}

interface CategoryBlueprint {
  id: string
  name: string
  icon?: LucideIcon
  kinds: DiagramNodeKind[]
}

const ENGINE_CATEGORIES: Record<DiagramEngineType, CategoryBlueprint[]> = {
  SOFTWARE_ARCHITECTURE: [
    { id: "services", name: "Servicios", icon: Server, kinds: ["apiGateway", "microservice", "externalApi", "server"] },
    { id: "data", name: "Datos y colas", icon: Database, kinds: ["database", "queue"] },
    { id: "cloud", name: "Nube", icon: Network, kinds: ["cloudComponent"] },
  ],
  UML_CLASS: [
    { id: "classes", name: "Clases", icon: Shapes, kinds: ["class", "interface", "abstractClass"] },
    { id: "structures", name: "Enumeraciones y paquetes", icon: Layers, kinds: ["enum", "enumeration", "package"] },
  ],
  MIND_MAP: [
    { id: "topics", name: "Mapa conceptual", icon: Sparkles, kinds: ["centralTopic", "topic", "subtopic"] },
  ],
  GENERIC: [
    { id: "process", name: "Procesos", icon: GitBranch, kinds: ["generic"] },
  ],
  DATABASE_ERD: [
    { id: "structure", name: "Estructura", icon: Database, kinds: ["erdDatabase", "erdSchema", "erdTable"] },
    {
      id: "objects",
      name: "Objetos y vistas",
      icon: Layers,
      kinds: ["erdView", "erdMaterializedView", "erdStoredProcedure", "erdFunction", "erdTrigger", "erdIndex"],
    },
  ],
  CLOUD_INFRASTRUCTURE: [],
}

function toPaletteItem(definition: NodeDefinition, categoryName: string): PaletteItem {
  return {
    id: definition.kind,
    label: definition.label,
    description: definition.description,
    keywords: [definition.kind, definition.label, definition.description, categoryName],
  }
}

export function getPaletteCategoriesForEngine(engine: DiagramEngineType): PaletteCategory[] {
  const definitions = getPaletteNodes(engine)
  return ENGINE_CATEGORIES[engine]
    .map((blueprint) => ({
      id: `${engine.toLowerCase()}:${blueprint.id}`,
      name: blueprint.name,
      icon: blueprint.icon,
      items: definitions
        .filter((definition) => blueprint.kinds.includes(definition.kind))
        .map((definition) => toPaletteItem(definition, blueprint.name)),
    }))
    .filter((category) => category.items.length > 0)
}

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
}

export function matchesPaletteItem(item: PaletteItem, query: string): boolean {
  const normalized = normalizeSearch(query)
  if (!normalized) return true
  return item.keywords.some((keyword) => normalizeSearch(keyword).includes(normalized))
}

export function filterPaletteCategories(
  categories: PaletteCategory[],
  query: string,
): PaletteCategory[] {
  if (!normalizeSearch(query)) return categories
  return categories
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => matchesPaletteItem(item, query)),
    }))
    .filter((category) => category.items.length > 0)
}

export function toggleCategory(expanded: Set<string>, id: string): Set<string> {
  const next = new Set(expanded)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

/** Search expands matching categories temporarily without changing the stored state. */
export function getEffectiveExpanded(
  expanded: Set<string>,
  visibleCategories: PaletteCategory[],
  searching: boolean,
): Set<string> {
  if (!searching) return expanded
  return new Set([...expanded, ...visibleCategories.map((category) => category.id)])
}
