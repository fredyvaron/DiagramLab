import { Fragment, useMemo, useState, type ReactNode } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"

import {
  filterPaletteCategories,
  getEffectiveExpanded,
  toggleCategory,
  type PaletteCategory,
  type PaletteItem,
} from "@/features/diagram/palette"
import { cn } from "@/lib/utils"

interface AccordionPaletteProps {
  categories: PaletteCategory[]
  query: string
  renderItem: (item: PaletteItem, categoryId: string) => ReactNode
  itemClassName?: string
  emptyMessage?: string
}

/**
 * Single reusable accordion for every palette (legacy engines and cloud providers).
 * Expansion is independent per category and starts collapsed; search only expands
 * matching categories temporarily, restoring the stored selection when cleared.
 */
export function AccordionPalette({
  categories,
  query,
  renderItem,
  itemClassName,
  emptyMessage = "Sin resultados.",
}: AccordionPaletteProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const searching = query.trim().length > 0

  const visible = useMemo(() => filterPaletteCategories(categories, query), [categories, query])
  const effectiveExpanded = getEffectiveExpanded(expanded, visible, searching)

  return (
    <div className="space-y-1">
      {visible.map((category, index) => {
        const open = effectiveExpanded.has(category.id)
        const Icon = category.icon
        return (
          <section
            key={category.id}
            className={cn(index > 0 && "border-t border-slate-100 pt-1")}
          >
            <button
              type="button"
              onClick={() => setExpanded((current) => toggleCategory(current, category.id))}
              aria-expanded={open}
              className="flex w-full items-center gap-2 rounded-md px-1 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {category.name}
              </span>
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {category.items.length}
              </span>
              {open ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              )}
            </button>

            <div
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div className={cn("grid grid-cols-1 gap-1.5 pb-2", itemClassName)}>
                  {category.items.map((item) => (
                    <Fragment key={item.id}>{renderItem(item, category.id)}</Fragment>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )
      })}

      {visible.length === 0 && (
        <p className="px-1 py-3 text-xs text-muted-foreground">{emptyMessage}</p>
      )}
    </div>
  )
}
