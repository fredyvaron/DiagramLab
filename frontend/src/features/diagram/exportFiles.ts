export type DiagramExportFormat = "png" | "svg" | "json" | "terraform" | "review"

const EXTENSIONS: Record<DiagramExportFormat, string> = {
  png: "png",
  svg: "svg",
  json: "json",
  terraform: "tf",
  review: "md",
}

export function toSafeFileName(input: string, format: DiagramExportFormat): string {
  const extension = EXTENSIONS[format]
  const base = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100)
  return `${base || "diagrama"}.${extension}`
}

function triggerDownload(url: string, fileName: string): void {
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.rel = "noopener"
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Some browsers cancel a download when its object URL is revoked in the same tick.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadBlob(blob: Blob, fileName: string): void {
  triggerDownload(URL.createObjectURL(blob), fileName)
}

export function downloadTextFile(raw: string, fileName: string, mimeType: string): void {
  triggerDownload(URL.createObjectURL(new Blob([raw], { type: mimeType })), fileName)
}
