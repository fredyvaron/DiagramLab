import { useEffect, useState } from "react"
import { LogIn, UserPlus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthStore } from "@/store/authStore"

export function LoginDialog() {
  const open = useAuthStore((state) => state.loginOpen)
  const closeLogin = useAuthStore((state) => state.closeLogin)
  const login = useAuthStore((state) => state.login)
  const register = useAuthStore((state) => state.register)
  const status = useAuthStore((state) => state.status)
  const error = useAuthStore((state) => state.error)
  const clearError = useAuthStore((state) => state.clearError)

  const [mode, setMode] = useState<"login" | "register">("login")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [localError, setLocalError] = useState("")
  const busy = status === "checking"

  const visibleError = error?.includes("401")
    ? "Correo o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo."
    : error

  useEffect(() => {
    if (open) {
      setLocalError("")
      setEmail("")
      setPassword("")
      clearError()
    }
  }, [open, clearError])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const normalized = email.trim().toLowerCase()
    if (!normalized || !password) {
      setLocalError("Ingresa tu correo y contraseña.")
      return
    }
    if (mode === "register" && password.length < 8) {
      setLocalError("La contraseña debe tener al menos 8 caracteres.")
      return
    }
    setLocalError("")
    const success = mode === "login" ? await login(normalized, password) : await register(normalized, password)
    if (success) setPassword("")
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : closeLogin())}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{mode === "login" ? "Iniciar sesión" : "Crear cuenta"}</DialogTitle>
          <DialogDescription>
            Conéctate a la API de DiagramLab para guardar tus proyectos y diagramas en el servidor. Tu sesión se
            mantiene en una cookie HttpOnly; la contraseña no se guarda en este navegador.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="auth-email">Correo electrónico</Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nombre@ejemplo.com"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="auth-password">Contraseña</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"}
              required
            />
          </div>

          {(localError || visibleError) && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {localError || visibleError}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={busy}>
            {mode === "login" ? <LogIn /> : <UserPlus />}
            {busy
              ? "Conectando..."
              : mode === "login"
                ? "Iniciar sesión"
                : "Registrarse e iniciar sesión"}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          {mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
          <button
            type="button"
            className="font-semibold text-primary hover:underline"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login")
              setLocalError("")
              clearError()
            }}
          >
            {mode === "login" ? "Regístrate" : "Inicia sesión"}
          </button>
        </p>
      </DialogContent>
    </Dialog>
  )
}
