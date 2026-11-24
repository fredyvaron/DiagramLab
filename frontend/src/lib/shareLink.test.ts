import { describe, expect, it } from "vitest"

import { ApiError } from "@/lib/api/client"
import { readShareToken, shareLoadErrorMessage } from "@/lib/shareLink"

describe("readShareToken", () => {
  it("prioriza el token del fragmento", () => {
    expect(readShareToken("old-token", "#share=fragment-token")).toBe("fragment-token")
  })

  it("admite el fragmento sin el carácter # y parámetros adicionales", () => {
    expect(readShareToken(null, "view=full&share=tok-123")).toBe("tok-123")
  })

  it("decodifica el token del fragmento", () => {
    expect(readShareToken(null, "#share=tok%20one")).toBe("tok one")
  })

  it("usa la query antigua como fallback", () => {
    expect(readShareToken("legacy-token", "")).toBe("legacy-token")
    expect(readShareToken("tok%20one", "#other=value")).toBe("tok one")
  })

  it("usa la query si el fragmento está vacío y devuelve null sin token", () => {
    expect(readShareToken("legacy-token", "#share=")).toBe("legacy-token")
    expect(readShareToken(null, "#share=")).toBe(null)
    expect(readShareToken(null, "#view=full")).toBe(null)
    expect(readShareToken("  ", "")).toBe(null)
  })
})

describe("shareLoadErrorMessage", () => {
  it("explica que el enlace caducó ante un 403 o 404 del enlace compartido", () => {
    const message = "Este enlace compartido ya no es válido o ha caducado. Pide uno nuevo."

    expect(shareLoadErrorMessage(new ApiError("Acceso denegado", 403), true)).toBe(message)
    expect(shareLoadErrorMessage(new ApiError("No encontrado", 404), true)).toBe(message)
  })

  it("usa el mensaje de la API para otros errores con share", () => {
    expect(shareLoadErrorMessage(new ApiError("Error interno", 500), true)).toBe("Error interno")
  })

  it("no aplica el mensaje de share sin token de share", () => {
    expect(shareLoadErrorMessage(new ApiError("No encontrado", 404), false)).toBe("No encontrado")
  })

  it("usa el mensaje genérico para errores que no son de la API", () => {
    expect(shareLoadErrorMessage(new Error("Fallo de red"), true)).toBe("Fallo de red")
    expect(shareLoadErrorMessage(null, true)).toBe("No se pudo conectar con el servidor.")
  })
})
