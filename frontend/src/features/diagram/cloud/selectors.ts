import {
  getCloudConnectors,
  getCloudServices,
} from "@/features/diagram/cloud/catalog"
import type { CloudServiceDefinition } from "@/features/diagram/cloud/types"
import type { CloudCategory, CloudProvider } from "@/features/diagram/types"

const FAVORITES_KEY = "diagramlab:cloud:favorites"
const RECENTS_KEY = "diagramlab:cloud:recents"
const MAX_RECENTS = 8

export interface CloudServiceFilter {
  query?: string
  category?: CloudCategory | "ALL"
  favoritesOnly?: boolean
  favorites?: string[]
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
}

export function matchesCloudService(definition: CloudServiceDefinition, query: string): boolean {
  const normalized = normalize(query)
  if (!normalized) return true
  const haystack = [
    definition.name,
    definition.description,
    definition.id,
    definition.category,
    ...definition.tags,
  ]
    .map(normalize)
    .join(" ")
  return haystack.includes(normalized)
}

export function filterCloudServices(
  definitions: CloudServiceDefinition[],
  filter: CloudServiceFilter = {},
): CloudServiceDefinition[] {
  const favorites = new Set(filter.favorites ?? [])
  return definitions.filter((definition) => {
    if (filter.category && filter.category !== "ALL" && definition.category !== filter.category) {
      return false
    }
    if (filter.favoritesOnly && !favorites.has(definition.id)) return false
    return matchesCloudService(definition, filter.query ?? "")
  })
}

export function groupCloudServicesByCategory(
  definitions: CloudServiceDefinition[],
): Array<{ category: CloudCategory; services: CloudServiceDefinition[] }> {
  const groups = new Map<CloudCategory, CloudServiceDefinition[]>()
  for (const definition of definitions) {
    const services = groups.get(definition.category) ?? []
    services.push(definition)
    groups.set(definition.category, services)
  }
  return [...groups.entries()].map(([category, services]) => ({ category, services }))
}

export function getPaletteServices(provider: CloudProvider): CloudServiceDefinition[] {
  const providerServices = getCloudServices(provider)
  if (provider === "GENERIC_INFRASTRUCTURE") return providerServices
  const genericIds = new Set(providerServices.map((service) => service.id))
  return [...providerServices, ...getCloudConnectors().filter((service) => !genericIds.has(service.id))]
}

function safeRead(key: string): string[] {
  if (typeof window === "undefined" || !window.localStorage) return []
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []
  } catch {
    return []
  }
}

function safeWrite(key: string, ids: string[]): void {
  if (typeof window === "undefined" || !window.localStorage) return
  try {
    window.localStorage.setItem(key, JSON.stringify(ids))
  } catch {
    // Storage can be disabled by the browser; preferences are non-critical.
  }
}

export function readFavoriteServiceIds(): string[] {
  return safeRead(FAVORITES_KEY)
}

export function writeFavoriteServiceIds(ids: string[]): void {
  safeWrite(FAVORITES_KEY, ids)
}

export function toggleFavoriteService(id: string, current: string[]): string[] {
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
}

export function readRecentServiceIds(): string[] {
  return safeRead(RECENTS_KEY)
}

export function writeRecentServiceIds(ids: string[]): void {
  safeWrite(RECENTS_KEY, ids)
}

export function pushRecentService(id: string, current: string[]): string[] {
  return [id, ...current.filter((item) => item !== id)].slice(0, MAX_RECENTS)
}
