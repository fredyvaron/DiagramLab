import { useState } from "react"
import { AlertCircle, Check, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { mockUser } from "@/data/mock"
import {
  DEFAULT_EDITOR_PREFERENCES,
  writeEditorPreferences,
  type EditorPreferences,
} from "@/hooks/useEditorPreferences"
import { useTheme, type ThemePreference } from "@/hooks/useTheme"
import { useAuthStore } from "@/store/authStore"
import { useEditorUiStore } from "@/store/editorStore"

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
  { value: "system", label: "Según el sistema" },
]

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const sessionEmail = useAuthStore((state) => state.email)
  const storeName = useEditorUiStore((state) => state.displayName)
  const storeShowGrid = useEditorUiStore((state) => state.showGrid)
  const storeActiveTool = useEditorUiStore((state) => state.activeTool)
  const applyPreferences = useEditorUiStore((state) => state.applyPreferences)

  const [name, setName] = useState(storeName)
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(theme)
  const [showGrid, setShowGrid] = useState(storeShowGrid)
  const [panMode, setPanMode] = useState(storeActiveTool === "pan")
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle")
  const email = sessionEmail ?? mockUser.email

  function markDirty() {
    setSaveState("idle")
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const preferences: EditorPreferences = {
      showGrid,
      panMode,
      displayName: name.trim() || DEFAULT_EDITOR_PREFERENCES.displayName,
    }
    const stored = writeEditorPreferences(preferences)
    applyPreferences(preferences)
    setTheme(selectedTheme)
    setSaveState(stored ? "saved" : "error")
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configuración</h1>
        <p className="mt-1 text-sm text-muted-foreground">Administra tu perfil y preferencias.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Perfil</CardTitle>
            <CardDescription>Información visible en tu workspace.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="settings-name">Nombre visible</Label>
              <Input
                id="settings-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  markDirty()
                }}
                placeholder="Tu nombre"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="settings-email">Correo electrónico</Label>
              <Input id="settings-email" type="email" value={email} readOnly className="opacity-70" />
              <p className="text-xs text-muted-foreground">
                El correo se toma de tu sesión activa y no se edita desde aquí.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Apariencia y lienzo</CardTitle>
            <CardDescription>Estas preferencias se aplican al abrir DiagramLab.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="settings-theme">Tema</Label>
              <select
                id="settings-theme"
                value={selectedTheme}
                onChange={(event) => {
                  setSelectedTheme(event.target.value as ThemePreference)
                  markDirty()
                }}
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {THEME_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(event) => {
                    setShowGrid(event.target.checked)
                    markDirty()
                  }}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">Mostrar cuadrícula</span>
                  <span className="block text-xs text-muted-foreground">
                    Puntos de referencia en el lienzo del editor.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
                <input
                  type="checkbox"
                  checked={panMode}
                  onChange={(event) => {
                    setPanMode(event.target.checked)
                    markDirty()
                  }}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium">Modo pan por defecto</span>
                  <span className="block text-xs text-muted-foreground">
                    Arrastrar mueve la cámara en lugar de seleccionar nodos.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button type="submit">Guardar preferencias</Button>
              <span aria-live="polite" className="text-sm">
                {saveState === "saved" && (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-4 w-4" /> Preferencias guardadas en este navegador
                  </span>
                )}
                {saveState === "error" && (
                  <span className="flex items-center gap-1 text-destructive">
                    <AlertCircle className="h-4 w-4" /> No se pudo acceder al almacenamiento local
                  </span>
                )}
              </span>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Plan y seguridad</CardTitle>
          <CardDescription>Detalles de tu suscripción actual.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-4">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-semibold">Plan {mockUser.plan}</p>
              <p className="text-xs text-muted-foreground">Diagramas ilimitados y colaboración.</p>
            </div>
          </div>
          <Separator />
          <p className="text-xs text-muted-foreground">
            Las preferencias y los diagramas se guardan en este navegador. Si inicias sesión, los
            diagramas se sincronizan también con la API.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
