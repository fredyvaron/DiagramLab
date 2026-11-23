import { useCallback, useEffect, useMemo, useState } from "react"
import { useReactFlow } from "@xyflow/react"
import { GripVertical, Info, Search, Star } from "lucide-react"

import { AccordionPalette } from "@/components/diagram/AccordionPalette"
import { CloudIcon } from "@/components/diagram/CloudIcon"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getRelationsForEngine } from "@/features/diagram/catalog"
import {
  CLOUD_CATEGORIES,
  CLOUD_PROVIDERS,
  getCloudCategoriesForProvider,
  getCloudCategoryLabel,
  getCloudProviderDefinition,
  tryGetCloudServiceDefinition,
} from "@/features/diagram/cloud/catalog"
import { setCloudDragPayload } from "@/features/diagram/cloud/dnd"
import { getPropertySchema } from "@/features/diagram/cloud/propertySchemas"
import {
  filterCloudServices,
  getPaletteServices,
  groupCloudServicesByCategory,
  pushRecentService,
  readFavoriteServiceIds,
  readRecentServiceIds,
  toggleFavoriteService,
  writeFavoriteServiceIds,
  writeRecentServiceIds,
} from "@/features/diagram/cloud/selectors"
import type { CloudServiceDefinition } from "@/features/diagram/cloud/types"
import {
  findFreeCenterPosition,
  type PaletteCategory,
  type PaletteItem,
} from "@/features/diagram/palette"
import { cn } from "@/lib/utils"
import type { CloudCategory, CloudProvider } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

export function CloudPalette() {
  const [provider, setProvider] = useState<CloudProvider>("AWS")
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<CloudCategory | "ALL">("ALL")
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState<string[]>(() => readFavoriteServiceIds())
  const [recents, setRecents] = useState<string[]>(() => readRecentServiceIds())
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const { screenToFlowPosition } = useReactFlow()
  const addCloudNode = useDiagramStore((state) => state.addCloudNode)
  const firstProvider = useDiagramStore((state) =>
    state.history.present.nodes.find(
      (node) => node.data.provider && node.data.provider !== "GENERIC_INFRASTRUCTURE",
    )?.data.provider,
  )

  useEffect(() => {
    if (firstProvider && firstProvider !== "AZURE") setProvider(firstProvider)
  }, [firstProvider])

  useEffect(() => writeFavoriteServiceIds(favorites), [favorites])
  useEffect(() => writeRecentServiceIds(recents), [recents])

  const definitions = useMemo(() => getPaletteServices(provider), [provider])
  const availableCategories = useMemo(() => {
    const available = getCloudCategoriesForProvider(provider)
    if (
      definitions.some((definition) => definition.category === "LOGICAL") &&
      !available.some((item) => item.id === "LOGICAL")
    ) {
      const logical = CLOUD_CATEGORIES.find((item) => item.id === "LOGICAL")
      if (logical) return [...available, logical]
    }
    return available
  }, [definitions, provider])

  // Text search is delegated to AccordionPalette so provider/category labels are searchable too.
  const filtered = useMemo(
    () => filterCloudServices(definitions, { category, favoritesOnly, favorites }),
    [definitions, category, favoritesOnly, favorites],
  )
  const grouped = useMemo(() => groupCloudServicesByCategory(filtered), [filtered])
  const recentServices = useMemo(
    () =>
      recents
        .map((id) => tryGetCloudServiceDefinition(id))
        .filter((service): service is CloudServiceDefinition => Boolean(service))
        .slice(0, 4),
    [recents],
  )
  const selected = selectedId ? tryGetCloudServiceDefinition(selectedId) : undefined
  const schema = selected ? getPropertySchema(selected.propertySchemaId) : undefined
  const providerDefinition = getCloudProviderDefinition(provider)
  const relations = useMemo(() => getRelationsForEngine("CLOUD_INFRASTRUCTURE"), [])

  const serviceToItem = useCallback(
    (service: CloudServiceDefinition): PaletteItem => ({
      id: service.id,
      label: service.name,
      description: service.description,
      keywords: [
        service.name,
        service.description,
        service.id,
        service.category,
        getCloudCategoryLabel(service.category),
        providerDefinition.label,
        providerDefinition.shortLabel,
        ...service.tags,
      ],
    }),
    [providerDefinition],
  )

  const categories = useMemo<PaletteCategory[]>(() => {
    const result: PaletteCategory[] = []
    if (recentServices.length > 0) {
      result.push({
        id: `cloud:${provider}:recents`,
        name: "Recientes",
        items: recentServices.map(serviceToItem),
      })
    }
    for (const group of grouped) {
      result.push({
        id: `cloud:${provider}:${group.category}`,
        name: `${getCloudCategoryLabel(group.category)} · ${group.services.length}`,
        items: group.services.map(serviceToItem),
      })
    }
    if (relations.length > 0) {
      result.push({
        id: `cloud:${provider}:relations`,
        name: "Relaciones cloud",
        items: relations.map<PaletteItem>((relation) => ({
          id: relation.kind,
          label: relation.label,
          description: relation.description,
          keywords: [relation.kind, relation.label, relation.description],
        })),
      })
    }
    return result
  }, [provider, recentServices, grouped, relations, serviceToItem])

  function remember(serviceId: string) {
    setRecents((current) => pushRecentService(serviceId, current))
  }

  function addAtCenter(serviceId: string) {
    const canvas = document.querySelector<HTMLElement>("[data-diagram-canvas]")
    const rect = canvas?.getBoundingClientRect()
    const point = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const occupied = useDiagramStore.getState().history.present.nodes
    addCloudNode(serviceId, findFreeCenterPosition(screenToFlowPosition(point), occupied))
    remember(serviceId)
  }

  function handleDragStart(event: React.DragEvent, serviceId: string) {
    setCloudDragPayload(event.dataTransfer, serviceId)
    event.dataTransfer.effectAllowed = "copy"
    setSelectedId(serviceId)
    remember(serviceId)
  }

  function handleFavorite(serviceId: string) {
    setFavorites((current) => toggleFavoriteService(serviceId, current))
  }

  function renderService(service: CloudServiceDefinition, compact = false) {
    const isFavorite = favorites.includes(service.id)
    return (
      <div
        key={service.id}
        role="button"
        tabIndex={0}
        draggable
        onDragStart={(event) => handleDragStart(event, service.id)}
        onDoubleClick={() => addAtCenter(service.id)}
        onClick={() => setSelectedId(service.id)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return
          event.preventDefault()
          setSelectedId(service.id)
        }}
        aria-pressed={selectedId === service.id}
        className={cn(
          "group flex w-full items-center gap-2 rounded-lg border px-2 text-left transition-colors",
          compact ? "py-1.5" : "py-2",
          selectedId === service.id
            ? "border-primary/40 bg-primary/5"
            : "border-transparent hover:border-slate-200 hover:bg-muted/70",
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50">
          <CloudIcon path={service.iconPath} name={service.name} className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold">{service.name}</span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {service.description}
          </span>
        </span>
        <button
          type="button"
          aria-label={
            isFavorite
              ? `Quitar ${service.name} de favoritos`
              : `Agregar ${service.name} a favoritos`
          }
          onClick={(event) => {
            event.stopPropagation()
            handleFavorite(service.id)
          }}
          className="rounded p-1 text-slate-300 hover:bg-white hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Star className={cn("h-3.5 w-3.5", isFavorite && "fill-amber-400 text-amber-500")} />
        </button>
        {!compact && (
          <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-muted-foreground" />
        )}
      </div>
    )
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

    const service = tryGetCloudServiceDefinition(item.id)
    return service ? renderService(service, categoryId.endsWith(":recents")) : null
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-r bg-white md:w-72">
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Infraestructura cloud</h2>
        <p className="text-[11px] text-muted-foreground">
          Arrastra un servicio al lienzo o haz doble clic.
        </p>
      </div>

      <div className="space-y-2 border-b px-3 py-3">
        <div className="grid grid-cols-4 gap-1">
          {CLOUD_PROVIDERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setProvider(item.id)
                setCategory("ALL")
                setSelectedId(null)
              }}
              title={item.description}
              className={cn(
                "rounded-md border px-1 py-1 text-[10px] font-bold transition-colors",
                provider === item.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-white text-muted-foreground hover:border-primary/40",
              )}
            >
              {item.shortLabel}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Buscar en ${providerDefinition.shortLabel}...`}
            aria-label="Buscar servicio cloud"
            className="h-9 pl-8 text-xs"
          />
        </div>

        <div className="flex gap-1.5">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as CloudCategory | "ALL")}
            aria-label="Filtrar por categoría cloud"
            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-white px-2 text-[11px] shadow-sm"
          >
            <option value="ALL">Todas las categorías</option>
            {availableCategories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant={favoritesOnly ? "default" : "outline"}
            size="sm"
            className="h-8 px-2"
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((current) => !current)}
          >
            <Star className={cn("h-3.5 w-3.5", favoritesOnly && "fill-current")} />
            <span className="sr-only">Solo favoritos</span>
          </Button>
        </div>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3 pb-6">
        {provider === "AZURE" && definitions.length === 0 && (
          <div className="rounded-lg border border-dashed bg-slate-50 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-700">
              <Info className="h-3.5 w-3.5" /> Proveedor preparado
            </div>
            El proveedor, las categorías y el esquema de persistencia ya están listos. El catálogo
            oficial de Azure aún no se ha incorporado.
          </div>
        )}

        <AccordionPalette
          categories={categories}
          query={query}
          renderItem={renderItem}
          emptyMessage={provider === "AZURE" ? "Sin servicios disponibles." : "Sin resultados."}
        />

        {selected && schema && (
          <section className="rounded-lg border bg-slate-50/80 p-3">
            <div className="flex items-start gap-2">
              <CloudIcon path={selected.iconPath} name={selected.name} className="mt-0.5 h-7 w-7" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{selected.name}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
                  {selected.description}
                </p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="outline" className="text-[9px]">
                {getCloudCategoryLabel(selected.category)}
              </Badge>
              <Badge variant="secondary" className="text-[9px]">
                {schema.label}
              </Badge>
            </div>
            <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
              Propiedades: {schema.fields.map((field) => field.label).join(" · ")}
            </p>
            <Button
              type="button"
              size="sm"
              className="mt-3 h-8 w-full text-[11px]"
              onClick={() => addAtCenter(selected.id)}
            >
              Agregar al centro
            </Button>
          </section>
        )}
      </div>
    </aside>
  )
}
