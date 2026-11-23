import { useCallback, useEffect, useState } from "react"

export type ThemePreference = "light" | "dark" | "system"

export const THEME_STORAGE_KEY = "diagramlab:theme"
export const THEME_CHANGE_EVENT = "diagramlab:theme-change"

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system"
}

function systemPrefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  )
}

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system"
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemePreference(stored)) return stored
  } catch {
    // Storage can be blocked; the system preference is still usable.
  }
  return "system"
}

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") return systemPrefersDark() ? "dark" : "light"
  return preference
}

export function applyTheme(preference: ThemePreference): void {
  if (typeof document === "undefined") return
  const isDark = resolveTheme(preference) === "dark"
  document.documentElement.classList.toggle("dark", isDark)
  document.documentElement.style.colorScheme = isDark ? "dark" : "light"
}

export function storeThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // The theme still applies for this session when storage is unavailable.
  }
  applyTheme(preference)
  window.dispatchEvent(new CustomEvent<ThemePreference>(THEME_CHANGE_EVENT, { detail: preference }))
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePreference>(readThemePreference)

  useEffect(() => {
    applyTheme(theme)
    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null
    if (theme !== "system" || !media) return
    const handleChange = () => applyTheme("system")
    media.addEventListener("change", handleChange)
    return () => media.removeEventListener("change", handleChange)
  }, [theme])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) setThemeState(readThemePreference())
    }
    const handleThemeChange = (event: Event) => {
      const detail = (event as CustomEvent<ThemePreference>).detail
      if (detail === "light" || detail === "dark" || detail === "system") setThemeState(detail)
    }
    window.addEventListener("storage", handleStorage)
    window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange)
    }
  }, [])

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next)
    storeThemePreference(next)
  }, [])

  return { theme, resolvedTheme: resolveTheme(theme), setTheme }
}
