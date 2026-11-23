import {
  captureDiagramPng,
  captureDiagramSvg,
  type ExportBackground,
} from "@/features/diagram/canvasCapture"
import { downloadBlob, downloadTextFile, toSafeFileName } from "@/features/diagram/exportFiles"

/** Exports the live canvas instead of a reconstructed SVG from the snapshot. */
export async function exportDiagramSvg(
  fileName: string,
  background: ExportBackground = "transparent",
): Promise<void> {
  const svg = await captureDiagramSvg(background)
  downloadTextFile(svg, toSafeFileName(fileName, "svg"), "image/svg+xml;charset=utf-8")
}

/** Rasterizes the live canvas at 2x resolution through html-to-image. */
export async function exportDiagramPng(
  fileName: string,
  scale = 2,
  background: ExportBackground = "canvas",
): Promise<void> {
  const blob = await captureDiagramPng(scale, background)
  downloadBlob(blob, toSafeFileName(fileName, "png"))
}
