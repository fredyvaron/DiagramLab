import { useEffect, useState } from "react"
import {
  Boxes,
  ClipboardCheck,
  Download,
  FileCode2,
  FileJson2,
  Image as ImageIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ExportBackground } from "@/features/diagram/canvasCapture"
import { toSafeFileName, type DiagramExportFormat } from "@/features/diagram/exportFiles"

const DEFAULT_FORMATS: DiagramExportFormat[] = ["png", "svg", "json"]

const FORMATS: Record<
  DiagramExportFormat,
  { label: string; hint: string; icon: typeof Download }
> = {
  png: { label: "PNG", hint: "Captura 2x", icon: ImageIcon },
  svg: { label: "SVG", hint: "Igual al canvas", icon: FileCode2 },
  json: { label: "JSON", hint: "Documento original", icon: FileJson2 },
  terraform: { label: "Terraform", hint: "HCL del modelo", icon: Boxes },
  review: { label: "Auditoría", hint: "Informe Markdown", icon: ClipboardCheck },
}

const BACKGROUNDS: { value: ExportBackground; label: string; hint: string }[] = [
  { value: "transparent", label: "Transparente", hint: "Sin rectángulo de fondo" },
  { value: "white", label: "Blanco", hint: "Fondo neutro" },
  { value: "canvas", label: "Claro", hint: "Color del lienzo" },
]

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  diagramName: string
  onExport: (
    format: DiagramExportFormat,
    fileName: string,
    background: ExportBackground,
  ) => void | Promise<void>
  availableFormats?: DiagramExportFormat[]
  onPreview?: (format: DiagramExportFormat) => string | null
}

export function ExportDialog({
  open,
  onOpenChange,
  diagramName,
  onExport,
  availableFormats,
  onPreview,
}: ExportDialogProps) {
  const formats = availableFormats ?? DEFAULT_FORMATS
  const initialFormat = formats.includes("png") ? "png" : formats[0] ?? "png"
  const formatKey = formats.join("|")
  const [format, setFormat] = useState<DiagramExportFormat>(initialFormat)
  const [background, setBackground] = useState<ExportBackground>("canvas")
  const [fileName, setFileName] = useState(diagramName)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setFormat(initialFormat)
      setBackground("canvas")
      setFileName(diagramName)
      setError("")
    }
    // formatKey detecta cambios de formatos sin depender de la identidad del arreglo.
  }, [open, diagramName, formatKey])

  function selectFormat(value: DiagramExportFormat) {
    setFormat(value)
    // SVG es un activo reutilizable: sin fondo salvo que se solicite explícitamente.
    setBackground(value === "svg" ? "transparent" : "canvas")
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!fileName.trim()) {
      setError("Escribe un nombre de archivo.")
      return
    }
    setBusy(true)
    setError("")
    try {
      await onExport(format, toSafeFileName(fileName, format), background)
      onOpenChange(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo exportar el diagrama.")
    } finally {
      setBusy(false)
    }
  }

  const preview = onPreview?.(format) ?? null
  const showBackground = format === "png" || format === "svg"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-w-md", preview !== null && "max-w-2xl")}>
        <DialogHeader>
          <DialogTitle>Exportar diagrama</DialogTitle>
          <DialogDescription>
            PNG y SVG capturan el lienzo real sin controles ni resaltes del editor. Terraform y la
            auditoría se generan como texto a partir del modelo validado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="export-filename">Nombre del archivo</Label>
            <Input
              id="export-filename"
              value={fileName}
              onChange={(event) => setFileName(event.target.value)}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label>Formato</Label>
            <div
              className={cn(
                "grid gap-2",
                formats.length > 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3",
              )}
              role="group"
              aria-label="Formato de exportación"
            >
              {formats.map((value) => {
                const item = FORMATS[value]
                const Icon = item.icon
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => selectFormat(value)}
                    aria-pressed={format === value}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-xs transition-colors",
                      format === value
                        ? "border-primary/50 bg-primary/5 text-primary ring-2 ring-primary/15"
                        : "text-muted-foreground hover:border-primary/30 hover:bg-muted/50",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="font-semibold">{item.label}</span>
                    <span className="text-[10px]">{item.hint}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {showBackground && (
            <div className="space-y-2">
              <Label>Fondo</Label>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Fondo de la imagen">
                {BACKGROUNDS.map(({ value, label, hint }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setBackground(value)}
                    aria-pressed={background === value}
                    title={hint}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-xs transition-colors",
                      background === value
                        ? "border-primary/50 bg-primary/5 font-semibold text-primary ring-2 ring-primary/15"
                        : "text-muted-foreground hover:border-primary/30 hover:bg-muted/50",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {preview !== null && (
            <div className="space-y-2">
              <Label htmlFor="export-preview">Vista previa</Label>
              <pre
                id="export-preview"
                aria-label="Vista previa de la exportación"
                className="max-h-[400px] overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed"
              >
                {preview}
              </pre>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              <Download /> {busy ? "Exportando..." : "Exportar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
