import { useState } from "react"
import { Outlet, useLocation } from "react-router-dom"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Header } from "@/components/layout/Header"
import { LoadTestEvidence } from "@/components/layout/LoadTestEvidence"
import { Sidebar, SidebarContent } from "@/components/layout/Sidebar"

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/diagrams": "Mis diagramas",
  "/templates": "Plantillas",
  "/team": "Equipo",
  "/settings": "Configuración",
  "/support": "Ayuda y soporte",
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? "DiagramLab"

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="left-0 top-0 h-full w-[280px] max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-y-0 border-l-0 p-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left"
        >
          <DialogTitle className="sr-only">Navegación</DialogTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </DialogContent>
      </Dialog>

      <div className="lg:pl-64">
        <Header title={title} onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8">
          <LoadTestEvidence />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
