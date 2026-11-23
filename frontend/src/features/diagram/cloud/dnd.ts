import { isCloudServiceId } from "@/features/diagram/cloud/catalog"

export const LEGACY_NODE_MIME = "application/diagramlab-node"
export const CLOUD_SERVICE_MIME = "application/diagramlab-cloud-service"

interface DataTransferWriter {
  setData: (type: string, value: string) => void
}

export function setCloudDragPayload(dataTransfer: DataTransferWriter, serviceId: string): void {
  dataTransfer.setData(CLOUD_SERVICE_MIME, serviceId)
  dataTransfer.setData("text/plain", serviceId)
}

export function parseCloudDragPayload(raw: string | null | undefined): string | null {
  if (!raw) return null
  return isCloudServiceId(raw) ? raw : null
}
