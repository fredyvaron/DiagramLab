import { lazy, Suspense, useEffect } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"

import { LoginDialog } from "@/components/auth/LoginDialog"
import { AppShell } from "@/components/layout/AppShell"
import { CommandPalette } from "@/components/layout/CommandPalette"
import { Skeleton } from "@/components/ui/skeleton"
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts"
import { applyTheme, readThemePreference } from "@/hooks/useTheme"
import { useAuthStore } from "@/store/authStore"

// Page-level code splitting: the editor and secondary screens load on demand.
const DashboardPage = lazy(() => import("@/pages/DashboardPage").then((module) => ({ default: module.DashboardPage })))
const DiagramsPage = lazy(() => import("@/pages/DiagramsPage").then((module) => ({ default: module.DiagramsPage })))
const EditorPage = lazy(() => import("@/pages/EditorPage").then((module) => ({ default: module.EditorPage })))
const SettingsPage = lazy(() => import("@/pages/SettingsPage").then((module) => ({ default: module.SettingsPage })))
const SupportPage = lazy(() => import("@/pages/SupportPage").then((module) => ({ default: module.SupportPage })))
const TeamPage = lazy(() => import("@/pages/TeamPage").then((module) => ({ default: module.TeamPage })))
const TemplatesPage = lazy(() => import("@/pages/TemplatesPage").then((module) => ({ default: module.TemplatesPage })))

// Runs at module evaluation, before React renders the first frame.
applyTheme(readThemePreference())

function GlobalShortcuts() {
  useKeyboardShortcuts()
  return null
}

function RouteFallback() {
  return (
    <div className="flex min-h-screen flex-col gap-4 p-8" role="status" aria-label="Cargando sección">
      <Skeleton className="h-10 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    </div>
  )
}

export default function App() {
  const restore = useAuthStore((state) => state.restore)

  useEffect(() => {
    void restore()
  }, [restore])

  return (
    <BrowserRouter>
      <GlobalShortcuts />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="diagrams" element={<DiagramsPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="support" element={<SupportPage />} />
          </Route>
          <Route path="editor/:diagramId" element={<EditorPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
      <LoginDialog />
      <CommandPalette />
    </BrowserRouter>
  )
}
