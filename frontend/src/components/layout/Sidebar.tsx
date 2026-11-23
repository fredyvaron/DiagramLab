import { Link, NavLink } from "react-router-dom"
import {
  ArrowUpRight,
  FolderOpen,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  Plus,
  Settings,
  Sparkles,
  UsersRound,
  Workflow,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { mockUser } from "@/data/mock"
import { useEditorUiStore } from "@/store/editorStore"

const mainNav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/diagrams", label: "Mis diagramas", icon: FolderOpen },
]

const toolNav = [
  { to: "/templates", label: "Plantillas", icon: LayoutTemplate },
  { to: "/team", label: "Equipo", icon: UsersRound },
]

const accountNav = [
  { to: "/settings", label: "Configuración", icon: Settings },
  { to: "/support", label: "Ayuda y soporte", icon: LifeBuoy },
]

function NavSection({
  title,
  items,
  onNavigate,
}: {
  title: string
  items: typeof mainNav
  onNavigate?: () => void
}) {
  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={cn("h-[18px] w-[18px]", isActive && "text-primary")} />
              <span>{label}</span>
              {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
            </>
          )}
        </NavLink>
      ))}
    </div>
  )
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const preferredName = useEditorUiStore((state) => state.displayName)
  const displayName = preferredName.trim() || mockUser.name
  const initials = displayName.slice(0, 2).toUpperCase()

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-glow">
          <Workflow className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight">DiagramLab</p>
          <p className="text-[11px] text-muted-foreground">Studio</p>
        </div>
      </div>

      <div className="px-4 pt-5">
        <Button asChild className="w-full justify-start shadow-glow">
          <NavLink to="/dashboard?create=true" onClick={onNavigate}>
            <Plus />
            Nuevo diagrama
          </NavLink>
        </Button>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-4 py-6">
        <NavSection title="Principal" items={mainNav} onNavigate={onNavigate} />
        <NavSection title="Herramientas" items={toolNav} onNavigate={onNavigate} />
        <NavSection title="Cuenta" items={accountNav} onNavigate={onNavigate} />
      </nav>

      <div className="shrink-0 space-y-3 border-t p-4">
        <div className="relative overflow-hidden rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4 dark:border-indigo-900/60 dark:from-indigo-950/60 dark:to-violet-950/60">
          <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-violet-200/40 blur-xl dark:bg-violet-500/10" />
          <Sparkles className="mb-2 h-4 w-4 text-violet-600 dark:text-violet-300" />
          <p className="text-sm font-semibold">Desbloquea más plantillas</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Accede a la biblioteca completa con el plan Pro.
          </p>
          <Link
            to="/settings"
            onClick={onNavigate}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            Ver planes <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex items-center gap-3 rounded-lg px-1 py-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-semibold">{displayName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{mockUser.plan} plan</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r bg-card lg:block">
      <SidebarContent />
    </aside>
  )
}
