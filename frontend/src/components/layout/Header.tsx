import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronDown, LogIn, LogOut, Menu, Search, Settings, UserRound } from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ThemeToggle } from "@/components/layout/ThemeToggle"
import { useCommandPalette } from "@/hooks/useCommandPalette"
import { useAuthStore } from "@/store/authStore"
import { useEditorUiStore } from "@/store/editorStore"

interface HeaderProps {
  title: string
  onMenuClick: () => void
}

export function Header({ title, onMenuClick }: HeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const email = useAuthStore((state) => state.email)
  const status = useAuthStore((state) => state.status)
  const openLogin = useAuthStore((state) => state.openLogin)
  const logout = useAuthStore((state) => state.logout)
  const preferredName = useEditorUiStore((state) => state.displayName)
  const openPalette = useCommandPalette((state) => state.openPalette)
  const isAuthenticated = status === "authenticated" && Boolean(email)
  const displayName = preferredName.trim() || (email ? email.split("@")[0] : "Modo local")
  const initials = displayName.slice(0, 2).toUpperCase()

  useEffect(() => {
    if (!profileOpen) return
    function handleOutside(event: MouseEvent) {
      if (!profileRef.current?.contains(event.target as Node)) setProfileOpen(false)
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false)
    }
    document.addEventListener("mousedown", handleOutside)
    document.addEventListener("keydown", handleEscape)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [profileOpen])

  function goToSettings() {
    setProfileOpen(false)
    navigate("/settings")
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/85 px-4 backdrop-blur-md sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
        aria-label="Abrir menú"
      >
        <Menu />
      </Button>

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold sm:text-base">{title}</p>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Organiza, diseña y comparte tus ideas.
        </p>
      </div>

      <div className="ml-auto hidden w-full max-w-xs md:block lg:max-w-sm">
        <button
          type="button"
          onClick={openPalette}
          aria-label="Buscar comandos y diagramas"
          aria-keyshortcuts="Meta+K Control+K"
          className="group flex h-10 w-full items-center gap-3 rounded-lg border border-input bg-muted/50 pl-3 pr-3 text-left text-sm text-muted-foreground outline-none transition-colors hover:border-primary/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">Buscar comandos y diagramas...</span>
          <kbd className="rounded border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="ml-auto flex items-center gap-1 md:ml-0">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={openPalette}
          aria-label="Buscar comandos y diagramas"
        >
          <Search />
        </Button>

        <ThemeToggle />

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => (isAuthenticated ? setProfileOpen((open) => !open) : openLogin())}
            className={cn(
              "flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
            aria-label={isAuthenticated ? "Menú de perfil" : "Iniciar sesión"}
            aria-expanded={isAuthenticated ? profileOpen : undefined}
          >
            <Avatar>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="hidden text-left leading-tight sm:block">
              <p className="text-xs font-semibold">{displayName}</p>
              <p className="text-[11px] text-muted-foreground">
                {isAuthenticated ? "Conectado a la API" : "Sin conexión · guardado local"}
              </p>
            </div>
            {isAuthenticated ? (
              <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" />
            ) : (
              <LogIn className="hidden h-4 w-4 text-muted-foreground sm:block" />
            )}
          </button>

          {profileOpen && isAuthenticated && (
            <div className="absolute right-0 top-12 z-50 w-56 rounded-lg border bg-popover p-1.5 shadow-xl">
              <div className="px-3 py-2">
                <p className="text-xs font-semibold">{displayName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{email}</p>
              </div>
              <Separator className="my-1" />
              <button
                type="button"
                onClick={goToSettings}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <UserRound className="h-4 w-4 text-muted-foreground" /> Mi perfil
              </button>
              <button
                type="button"
                onClick={goToSettings}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <Settings className="h-4 w-4 text-muted-foreground" /> Configuración
              </button>
              <Separator className="my-1" />
              <button
                type="button"
                onClick={() => {
                  logout()
                  setProfileOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" /> Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
