import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { ReactFlowProvider } from "@xyflow/react"
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock3,
  Download,
  Grid3X3,
  Hand,
  History,
  Layers3,
  MessageSquare,
  MousePointer2,
  Redo2,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Users,
  Wand2,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { readShareToken, shareLoadErrorMessage } from "@/lib/shareLink"
import {
  apiErrorMessage,
  canComment as roleCanComment,
  canEdit as roleCanEdit,
  getDiagram,
  getSharedDiagram,
  getSharedRole,
  type DiagramResponse,
  type ShareRole,
} from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LoadTestEvidence } from "@/components/layout/LoadTestEvidence"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { DiagramCanvas } from "@/components/diagram/DiagramCanvas"
import { DiagramPalette } from "@/components/diagram/DiagramPalette"
import { CommentsPanel } from "@/components/diagram/collab/CommentsPanel"
import { PresenceBar } from "@/components/diagram/collab/PresenceBar"
import { ShareDialog } from "@/components/diagram/collab/ShareDialog"
import { VersionHistoryDialog } from "@/components/diagram/collab/VersionHistoryDialog"
import { ExportDialog } from "@/components/diagram/ExportDialog"
import { PropertiesPanel } from "@/components/diagram/PropertiesPanel"
import type { ExportBackground } from "@/features/diagram/canvasCapture"
import { toEngineType } from "@/features/diagram/catalog"
import { engineFromDiagramResponse, isUuid, toLegacyDiagramType } from "@/features/diagram/backendMapper"
import { createDemoDiagram } from "@/features/diagram/demoDiagrams"
import { generateCloudTerraform } from "@/features/diagram/cloud/terraform"
import { createCloudHaTemplate } from "@/features/diagram/cloud/factories"
import { downloadTextFile, type DiagramExportFormat } from "@/features/diagram/exportFiles"
import { exportDiagramPng, exportDiagramSvg } from "@/features/diagram/exportImage"
import { canRedo, canUndo } from "@/features/diagram/history"
import { reviewArchitecture, type ReviewFinding } from "@/features/diagram/review"
import { parseDiagram, storageKey } from "@/features/diagram/serialization"
import type { DiagramEngineType, DiagramSnapshot } from "@/features/diagram/types"
import { ERD_ENGINES } from "@/features/diagram/database/dataTypes"
import { useAutoSave } from "@/features/diagram/useAutoSave"
import { useDiagramRealtime } from "@/hooks/useDiagramRealtime"
import { mockProjects } from "@/data/mock"
import { useAuthStore } from "@/store/authStore"
import { useCollabStore } from "@/store/collabStore"
import { useEditorUiStore } from "@/store/editorStore"
import { useDiagramStore } from "@/store/diagramStore"
import { DIAGRAM_TYPE_LABELS, type DiagramType } from "@/types/diagram"

const SHARED_DIAGRAM_NOTICE = (role: ShareRole) =>
  `Enlace compartido (${role}): carga disponible desde la API pública`

function parseDiagramType(value: string | null): DiagramType {
  if (
    value === "architecture" ||
    value === "uml" ||
    value === "concept" ||
    value === "process" ||
    value === "database" ||
    value === "infrastructure"
  ) {
    return value
  }
  return "architecture"
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Huella estable del documento: ignora selección, arrastre y marcas de tiempo. */
function stableStringify(value: unknown): string {
  const seen = new WeakSet<object>()
  function normalize(current: unknown): unknown {
    if (Array.isArray(current)) return current.map(normalize)
    if (current && typeof current === "object") {
      if (seen.has(current)) return null
      seen.add(current)
      const record = current as Record<string, unknown>
      const result: Record<string, unknown> = {}
      for (const key of Object.keys(record).sort()) {
        if (key === "selected" || key === "dragging") continue
        result[key] = normalize(record[key])
      }
      return result
    }
    return current
  }
  return JSON.stringify(normalize(value))
}

function documentFingerprint(raw: string): string | null {
  const document = parseDiagram(raw)
  if (!document) return null
  return stableStringify({
    engine: document.engine,
    name: document.name,
    snapshot: document.snapshot,
  })
}

/** Acepta el evento del broker, un documento persistido o el contenido JSON de la API. */
function documentRawFromUpdate(update: unknown): string | null {
  if (typeof update === "string") return update.trim() || null
  if (!isRecord(update)) return null
  if (typeof update.content === "string") return update.content.trim() || null
  if (typeof update.document === "string") return update.document.trim() || null
  if (isRecord(update.document)) return JSON.stringify(update.document)
  if (isRecord(update.snapshot)) return JSON.stringify(update)
  return null
}

function severityLabel(severity: ReviewFinding["severity"]): string {
  if (severity === "critical") return "Crítica"
  if (severity === "warning") return "Advertencia"
  return "Información"
}

function buildReviewMarkdown(
  snapshot: DiagramSnapshot,
  name: string,
  engine: DiagramEngineType,
): string {
  const findings = reviewArchitecture(snapshot, engine)
  const lines = [
    `# Auditoría de ${name}`,
    "",
    `Tipo de diagrama: ${engine}`,
    `Hallazgos: ${findings.length}`,
    "",
  ]
  if (findings.length === 0) {
    lines.push("No se encontraron hallazgos con las reglas actuales.", "")
    return lines.join("\n")
  }
  for (const finding of findings) {
    lines.push(`## [${severityLabel(finding.severity)}] ${finding.title}`, "")
    lines.push(finding.detail, "")
    if (finding.nodeId) lines.push(`Nodo: \`${finding.nodeId}\``, "")
  }
  return lines.join("\n")
}

interface ResolvedDiagram {
  engine: ReturnType<typeof toEngineType>
  name: string
  legacyType: DiagramType
  document: ReturnType<typeof parseDiagram>
  remoteId: string | null
  version: number | null
}

type PendingAction = "restore" | "template-aws" | "template-gcp" | "import"

const CONFIRMATIONS: Record<PendingAction, { title: string; description: string; label: string }> = {
  restore: {
    title: "Restaurar diagrama",
    description: "Se descartarán los cambios sin guardar y volverás a la última versión guardada.",
    label: "Restaurar",
  },
  "template-aws": {
    title: "Cargar plantilla HA de AWS",
    description: "La plantilla reemplazará todos los nodos y conexiones del lienzo actual.",
    label: "Cargar plantilla",
  },
  "template-gcp": {
    title: "Cargar plantilla HA de Google Cloud",
    description: "La plantilla reemplazará todos los nodos y conexiones del lienzo actual.",
    label: "Cargar plantilla",
  },
  import: {
    title: "Importar diagrama",
    description: "El archivo reemplazará el contenido actual del lienzo. Podrás deshacerlo.",
    label: "Importar",
  },
}

export function EditorPage() {
  const { diagramId = "new" } = useParams()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [resolved, setResolved] = useState<ResolvedDiagram | null>(null)
  const [shareRole, setShareRole] = useState<ShareRole | null>(null)
  const [loadError, setLoadError] = useState("")
  const [sharedNotice, setSharedNotice] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const pendingImportRef = useRef("")
  const lastRemoteFingerprintRef = useRef<string | null>(null)

  const credentials = useAuthStore((state) => state.credentials)
  const openLogin = useAuthStore((state) => state.openLogin)
  const { activeTool, showGrid, setActiveTool, toggleGrid } = useEditorUiStore()

  useAutoSave()

  const queryName = searchParams.get("name") ?? "Diagrama sin título"
  const queryType = parseDiagramType(searchParams.get("type"))
  const shareToken = readShareToken(searchParams.get("share"), location.hash) ?? undefined

  useEffect(() => {
    if (diagramId !== "new") return
    const localId = `local-${crypto.randomUUID()}`
    navigate(`/editor/${localId}?${searchParams.toString()}${location.hash}`, { replace: true })
  }, [diagramId, location.hash, navigate, searchParams])

  useEffect(() => {
    let active = true
    setLoadError("")
    setShareRole(null)
    setSharedNotice(shareToken ? "Enlace compartido: comprobando permisos..." : "")

    const localProject = mockProjects.find((item) => item.id === diagramId)
    const fallbackName = localProject?.name ?? queryName
    const fallbackType = localProject?.type ?? queryType
    const localResolved = (): ResolvedDiagram => {
      let persisted: ReturnType<typeof parseDiagram> = null
      try {
        persisted = parseDiagram(window.localStorage.getItem(storageKey(diagramId)))
      } catch {
        // Fall back to the query parameters when storage is unavailable.
      }
      const engine = persisted?.engine ?? toEngineType(fallbackType)
      return {
        engine,
        name: persisted?.name ?? fallbackName,
        legacyType: persisted ? toLegacyDiagramType(engine) : fallbackType,
        document: persisted,
        remoteId: null,
        version: null,
      }
    }

    const fromResponse = (response: DiagramResponse): ResolvedDiagram => {
      const document = parseDiagram(response.content)
      const engine = document?.engine ?? engineFromDiagramResponse(response)
      return {
        engine,
        name: document?.name ?? response.name,
        legacyType: toLegacyDiagramType(engine),
        document,
        remoteId: response.id,
        version: response.version,
      }
    }

    if (shareToken) {
      setResolved(null)
      Promise.all([getSharedDiagram(shareToken), getSharedRole(shareToken)])
        .then(([response, role]) => {
          if (!active) return
          setShareRole(role)
          setSharedNotice(SHARED_DIAGRAM_NOTICE(role))
          setResolved(fromResponse(response))
        })
        .catch((error) => {
          if (!active) return
          setLoadError(shareLoadErrorMessage(error, true))
          setSharedNotice("Enlace compartido: no se pudieron comprobar los permisos.")
          setResolved(localResolved())
        })
      return () => {
        active = false
      }
    }

    if (isUuid(diagramId) && credentials) {
      setResolved(null)
      getDiagram(credentials, diagramId)
        .then((response) => {
          if (!active) return
          setResolved(fromResponse(response))
        })
        .catch((error) => {
          if (!active) return
          setLoadError(apiErrorMessage(error))
          setResolved(localResolved())
        })
    } else {
      setResolved(localResolved())
    }

    return () => {
      active = false
    }
  }, [diagramId, credentials, queryName, queryType, reloadKey, shareToken])

  const initialize = useDiagramStore((state) => state.initialize)
  const setApiCredentials = useDiagramStore((state) => state.setApiCredentials)
  const setShareContext = useDiagramStore((state) => state.setShareContext)
  const loadTemplate = useDiagramStore((state) => state.loadTemplate)
  const diagramName = useDiagramStore((state) => state.name)
  const diagramEngine = useDiagramStore((state) => state.engine)
  const setName = useDiagramStore((state) => state.setName)
  const history = useDiagramStore((state) => state.history)
  const isDirty = useDiagramStore((state) => state.isDirty)
  const saveStatus = useDiagramStore((state) => state.saveStatus)
  const saveError = useDiagramStore((state) => state.saveError)
  const remoteId = useDiagramStore((state) => state.remoteId)
  const undo = useDiagramStore((state) => state.undo)
  const redo = useDiagramStore((state) => state.redo)
  const save = useDiagramStore((state) => state.save)
  const restore = useDiagramStore((state) => state.restore)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)
  const exportDiagram = useDiagramStore((state) => state.exportDiagram)
  const importDiagram = useDiagramStore((state) => state.importDiagram)
  const erdEngine = useDiagramStore((state) => state.erdEngine)
  const setErdEngine = useDiagramStore((state) => state.setErdEngine)
  const applyErdLayout = useDiagramStore((state) => state.applyErdLayout)

  useEffect(() => {
    setApiCredentials(credentials)
  }, [credentials, setApiCredentials])

  useEffect(() => {
    setShareContext(shareToken ?? null, shareRole)
  }, [shareToken, shareRole, setShareContext])

  useEffect(() => {
    if (!resolved) return
    initialize(diagramId, resolved.engine, resolved.name, {
      document: resolved.document,
      remoteId: resolved.remoteId,
      version: resolved.version,
    })
  }, [diagramId, resolved, initialize])

  useEffect(() => {
    lastRemoteFingerprintRef.current = null
  }, [diagramId, reloadKey])

  const collaborationId = isUuid(diagramId)
    ? diagramId
    : typeof remoteId === "string" && isUuid(remoteId)
      ? remoteId
      : ""
  const realtimeEnabled = collaborationId.length > 0 && Boolean(credentials || shareToken)
  const canBroadcast = shareToken
    ? roleCanEdit(shareRole)
    : Boolean(credentials) && collaborationId.length > 0
  const canCommentDiagram = shareToken
    ? roleCanComment(shareRole)
    : Boolean(credentials)
  const canManageComments = !shareToken && Boolean(credentials)
  const canSave = !shareToken || roleCanEdit(shareRole)
  const canEditDiagram = shareToken ? roleCanEdit(shareRole) : true
  const collabDiagramId = collaborationId || diagramId

  const handleRemoteUpdate = useCallback((update?: unknown) => {
    const snapshot = useCollabStore.getState().remoteSnapshot
    const raw = documentRawFromUpdate(snapshot ? snapshot.content : update)
    if (!raw) return
    const fingerprint = documentFingerprint(raw)
    if (!fingerprint) return
    const currentFingerprint = documentFingerprint(useDiagramStore.getState().exportDiagram())
    if (fingerprint === currentFingerprint || fingerprint === lastRemoteFingerprintRef.current) return
    lastRemoteFingerprintRef.current = fingerprint
    useDiagramStore.getState().applyRemoteSnapshot(raw, snapshot?.version)
  }, [])

  const {
    connectionState,
    participants,
    cursors,
    sendUpdate,
    sendCursor,
  } = useDiagramRealtime({
    diagramId: collabDiagramId,
    enabled: realtimeEnabled,
    shareToken,
    onRemoteUpdate: handleRemoteUpdate,
    canSendActivity: canCommentDiagram,
    canSendUpdates: canBroadcast,
  })

  const sendUpdateRef = useRef(sendUpdate)
  sendUpdateRef.current = sendUpdate

  const publishDiagram = useCallback(() => {
    if (!canBroadcast) return
    const raw = useDiagramStore.getState().exportDiagram()
    if (!raw) return
    const fingerprint = documentFingerprint(raw)
    if (!fingerprint || fingerprint === lastRemoteFingerprintRef.current) return
    const version = useDiagramStore.getState().version ?? undefined
    sendUpdateRef.current(raw, version)
  }, [canBroadcast])

  useEffect(() => {
    if (!realtimeEnabled || !canBroadcast) return
    let timer: number | undefined
    let lastPublished = documentFingerprint(useDiagramStore.getState().exportDiagram())

    const unsubscribe = useDiagramStore.subscribe((state, previous) => {
      if (state.isExporting) return
      if (state.history.present === previous.history.present && state.name === previous.name) return
      const fingerprint = documentFingerprint(useDiagramStore.getState().exportDiagram())
      if (!fingerprint || fingerprint === lastPublished) return
      lastPublished = fingerprint
      if (timer !== undefined) window.clearTimeout(timer)
      timer = window.setTimeout(() => publishDiagram(), 350)
    })

    return () => {
      unsubscribe()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [realtimeEnabled, canBroadcast, publishDiagram])

  const saveLabel = useMemo(() => {
    if (saveStatus === "saving") return "Guardando..."
    if (saveStatus === "error") return "Error al guardar"
    if (isDirty) return "Cambios sin guardar"
    return remoteId ? "Guardado en la API" : "Guardado localmente"
  }, [saveStatus, isDirty, remoteId])

  const availableFormats = useMemo<DiagramExportFormat[]>(() => {
    const formats: DiagramExportFormat[] = ["png", "svg", "json"]
    if (diagramEngine === "CLOUD_INFRASTRUCTURE") formats.push("terraform")
    formats.push("review")
    return formats
  }, [diagramEngine])

  function buildTextExport(format: "terraform" | "review"): string | null {
    const snapshot = useDiagramStore.getState().history.present
    if (format === "terraform") {
      if (diagramEngine !== "CLOUD_INFRASTRUCTURE") return null
      return generateCloudTerraform(snapshot, { projectName: diagramName })
    }
    return buildReviewMarkdown(snapshot, diagramName, diagramEngine)
  }

  function handlePreview(format: DiagramExportFormat): string | null {
    if (format !== "terraform" && format !== "review") return null
    return buildTextExport(format)
  }

  async function handleExport(
    format: DiagramExportFormat,
    fileName: string,
    background: ExportBackground,
  ) {
    if (format === "terraform" || format === "review") {
      const content = buildTextExport(format)
      if (content === null) {
        throw new Error("Terraform solo está disponible para diagramas de infraestructura cloud.")
      }
      const mimeType =
        format === "terraform" ? "text/plain;charset=utf-8" : "text/markdown;charset=utf-8"
      downloadTextFile(content, fileName, mimeType)
      return
    }
    if (format === "json") {
      downloadTextFile(exportDiagram(), fileName, "application/json")
      return
    }
    // React must commit the deselection before html-to-image clones the canvas.
    flushSync(() => useDiagramStore.getState().beginExport())
    try {
      if (format === "svg") await exportDiagramSvg(fileName, background)
      else await exportDiagramPng(fileName, 2, background)
    } finally {
      flushSync(() => useDiagramStore.getState().endExport())
    }
  }

  function canvasHasContent(): boolean {
    const { nodes, edges } = useDiagramStore.getState().history.present
    return nodes.length > 0 || edges.length > 0
  }

  function handleRestore() {
    if (isDirty) setPendingAction("restore")
    else void restore()
  }

  function handleTemplate(provider: "AWS" | "GOOGLE_CLOUD") {
    if (canvasHasContent()) {
      setPendingAction(provider === "AWS" ? "template-aws" : "template-gcp")
      return
    }
    loadTemplate(
      createCloudHaTemplate(provider),
      `Plantilla HA de ${provider === "AWS" ? "AWS" : "Google Cloud"} cargada.`,
    )
  }

  function handleLoadDemo() {
    if (!resolved || !canEditDiagram || canvasHasContent()) return
    loadTemplate(
      createDemoDiagram(resolved.engine, erdEngine),
      "Ejemplo cargado. Puedes editarlo o deshacerlo.",
    )
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    const raw = await file.text()
    if (canvasHasContent()) {
      pendingImportRef.current = raw
      setPendingAction("import")
      return
    }
    importDiagram(raw)
  }

  function confirmPending() {
    const action = pendingAction
    setPendingAction(null)
    if (!action) return
    if (action === "restore") void restore()
    if (action === "template-aws") {
      loadTemplate(createCloudHaTemplate("AWS"), "Plantilla HA de AWS cargada.")
    }
    if (action === "template-gcp") {
      loadTemplate(createCloudHaTemplate("GOOGLE_CLOUD"), "Plantilla HA de Google Cloud cargada.")
    }
    if (action === "import") {
      const raw = pendingImportRef.current
      pendingImportRef.current = ""
      if (raw) importDiagram(raw)
    }
  }

  const needsLogin = isUuid(diagramId) && !credentials && !shareToken

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      <LoadTestEvidence compact />
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-white px-3 sm:px-5">
        <Button variant="ghost" size="icon" asChild className="shrink-0">
          <Link to="/dashboard" aria-label="Volver al dashboard">
            <ArrowLeft />
          </Link>
        </Button>

        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
          <Sparkles className="h-4 w-4" />
        </div>

        <Input
          value={diagramName}
          onChange={(event) => setName(event.target.value)}
          disabled={!canEditDiagram}
          aria-label="Nombre del diagrama"
          title={canEditDiagram ? undefined : "Tu rol en este enlace no permite editar el nombre"}
          className="h-9 max-w-[180px] border-transparent bg-transparent px-2 text-sm font-semibold shadow-none hover:border-input focus-visible:border-input focus-visible:bg-white sm:max-w-xs"
        />

        <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">
          {DIAGRAM_TYPE_LABELS[resolved?.legacyType ?? queryType]}
        </Badge>

        <span
          className={cn(
            "ml-1 hidden items-center gap-1 text-xs md:flex",
            saveStatus === "error"
              ? "text-destructive"
              : saveStatus === "saving"
                ? "text-indigo-600"
                : isDirty
                  ? "text-amber-600"
                  : "text-emerald-600",
          )}
          title={saveError ?? undefined}
          role="status"
          aria-live="polite"
        >
          {saveStatus === "error" ? (
            <AlertCircle className="h-3.5 w-3.5" />
          ) : saveStatus === "saving" || isDirty ? (
            <Clock3 className="h-3.5 w-3.5" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          {saveLabel}
        </span>

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={undo}
            disabled={!canEditDiagram || !canUndo(history)}
            aria-label="Deshacer"
            title={canEditDiagram ? "Deshacer" : "Tu rol en este enlace no permite deshacer cambios"}
          >
            <Undo2 />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={redo}
            disabled={!canEditDiagram || !canRedo(history)}
            aria-label="Rehacer"
            title={canEditDiagram ? "Rehacer" : "Tu rol en este enlace no permite rehacer cambios"}
          >
            <Redo2 />
          </Button>
          <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />
          <Button
            variant="outline"
            size="sm"
            onClick={handleRestore}
            disabled={!canEditDiagram}
            title={canEditDiagram ? undefined : "Tu rol en este enlace no permite restaurar el diagrama"}
            className="hidden sm:inline-flex"
          >
            <Layers3 /> Restaurar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setExportOpen(true)} className="hidden sm:inline-flex">
            <Download /> Exportar
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleRestore}
            disabled={!canEditDiagram}
            aria-label="Restaurar diagrama"
            title={canEditDiagram ? "Restaurar" : "Tu rol en este enlace no permite restaurar el diagrama"}
            className="sm:hidden"
          >
            <Layers3 />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setExportOpen(true)}
            aria-label="Exportar diagrama"
            title="Exportar"
            className="sm:hidden"
          >
            <Download />
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            disabled={!canEditDiagram}
            onChange={handleImport}
          />
          <Button
            variant="outline"
            size="icon"
            onClick={() => fileInputRef.current?.click()}
            disabled={!canEditDiagram}
            aria-label="Importar JSON"
            title={canEditDiagram ? "Importar JSON" : "Tu rol en este enlace no permite importar un diagrama"}
          >
            <Upload />
          </Button>

          {canCommentDiagram && (
            <>
              <Separator orientation="vertical" className="mx-1 hidden h-6 lg:block" />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCommentsOpen(true)}
                aria-label="Comentarios"
                title="Comentarios"
              >
                <MessageSquare />
              </Button>
            </>
          )}
          {!shareToken && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShareOpen(true)}
                aria-label="Compartir"
                title="Compartir"
              >
                <Share2 />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setVersionsOpen(true)}
                aria-label="Versiones"
                title="Versiones"
              >
                <History />
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setAuditOpen(true)}
            aria-label="Auditoría"
            title="Auditoría"
          >
            <ShieldCheck />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={publishDiagram}
            disabled={!canBroadcast}
            aria-label="Sincronizar"
            title={
              canBroadcast
                ? "Sincronizar cambios"
                : "La sincronización requiere permisos de edición"
            }
          >
            <RefreshCw />
          </Button>

          <Button
            size="sm"
            className="ml-1"
            onClick={() => void save()}
            disabled={!canSave}
            title={canSave ? undefined : "Tu rol en este enlace no permite guardar cambios"}
          >
            <Save /> Guardar
          </Button>
        </div>
      </header>

      {sharedNotice && (
        <div className="flex shrink-0 items-center gap-2 border-b border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-800">
          <Users className="h-3.5 w-3.5 shrink-0" />
          <span>{sharedNotice}</span>
        </div>
      )}

      {(loadError || needsLogin) && (
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1">
            {needsLogin
              ? "Este diagrama está guardado en la API. Inicia sesión para restaurarlo."
              : `No se pudo cargar desde la API: ${loadError}. ${
                  resolved?.document
                    ? "Se abrió la copia guardada en este navegador."
                    : "Se abrió un lienzo local vacío."
                }`}
          </span>
          {needsLogin ? (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={openLogin}>
              Iniciar sesión
            </Button>
          ) : (
            <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setReloadKey((key) => key + 1)}>
              Reintentar
            </Button>
          )}
        </div>
      )}

      <div className="flex h-11 shrink-0 items-center gap-2 border-b bg-white px-3 sm:px-5">
        {canEditDiagram && (
          <Button
            variant="outline"
            size="sm"
            className="md:hidden"
            onClick={() => setPaletteOpen(true)}
          >
            <Layers3 /> Nodos
          </Button>
        )}

        <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
          <button
            type="button"
            onClick={() => setActiveTool("select")}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
              activeTool === "select" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <MousePointer2 className="h-3.5 w-3.5" /> Seleccionar
          </button>
          <button
            type="button"
            onClick={() => setActiveTool("pan")}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
              activeTool === "pan" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <Hand className="h-3.5 w-3.5" /> Mover
          </button>
        </div>

        <button
          type="button"
          onClick={toggleGrid}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
            showGrid
              ? "border-primary/30 bg-primary/5 text-primary"
              : "bg-white text-muted-foreground hover:bg-muted",
          )}
        >
          <Grid3X3 className="h-3.5 w-3.5" /> Cuadrícula
        </button>

        <Button
          variant="ghost"
          size="sm"
          onClick={deleteSelection}
          disabled={!canEditDiagram}
          title={canEditDiagram ? "Eliminar selección (Supr)" : "Tu rol en este enlace no permite eliminar elementos"}
          className="hidden sm:inline-flex"
        >
          <Trash2 /> Eliminar
        </Button>

        {resolved && canEditDiagram && !canvasHasContent() && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleLoadDemo}
            aria-label="Cargar ejemplo"
            title="Cargar un ejemplo editable en el lienzo vacío"
          >
            <BookOpen /> <span className="hidden md:inline">Cargar ejemplo</span>
          </Button>
        )}

        <div className="ml-2 hidden min-w-0 items-center sm:flex">
          <PresenceBar participants={participants} connectionState={connectionState} />
        </div>

        <div className="hidden items-center gap-1 lg:flex">
          <Separator orientation="vertical" className="mx-1 h-6" />
          {resolved?.engine === "DATABASE_ERD" && (
            <>
              <select
                aria-label="Motor de base de datos"
                value={erdEngine}
                onChange={(event) => setErdEngine(event.target.value as typeof erdEngine)}
                className="h-8 rounded-md border bg-white px-2 text-xs"
              >
                {ERD_ENGINES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={applyErdLayout}
                disabled={!canEditDiagram}
                title={canEditDiagram ? undefined : "Tu rol en este enlace no permite reorganizar el diagrama"}
              >
                <Wand2 /> Auto layout
              </Button>
            </>
          )}
        </div>

        {resolved?.engine === "CLOUD_INFRASTRUCTURE" && (
          <div className="hidden items-center gap-1 lg:flex">
            <Separator orientation="vertical" className="mx-1 h-6" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTemplate("AWS")}
              disabled={!canEditDiagram}
              title={canEditDiagram ? undefined : "Tu rol en este enlace no permite cargar plantillas"}
            >
              HA AWS
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTemplate("GOOGLE_CLOUD")}
              disabled={!canEditDiagram}
              title={canEditDiagram ? undefined : "Tu rol en este enlace no permite cargar plantillas"}
            >
              HA GCP
            </Button>
          </div>
        )}

        {canEditDiagram && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto xl:hidden"
            onClick={() => setPropertiesOpen(true)}
          >
            <SlidersHorizontal /> Propiedades
          </Button>
        )}
        <span className="ml-auto hidden text-xs text-muted-foreground xl:block">
          ⌘ / Ctrl + clic para multiselección · Shift + arrastrar para seleccionar área · Supr para eliminar
        </span>
      </div>

      <ReactFlowProvider>
        <div className="flex min-h-0 flex-1">
          {canEditDiagram && (
            <div className="hidden md:flex">
              <DiagramPalette />
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col">
            {realtimeEnabled && connectionState === "disconnected" && resolved && (
              <div
                role="status"
                className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-800"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Conexión en tiempo real perdida. Los cambios se guardarán localmente hasta que se restablezca.
                </span>
              </div>
            )}
            <div className="min-h-0 flex-1">
              <DiagramCanvas
                showGrid={showGrid}
                panMode={activeTool === "pan"}
                cursors={cursors}
                onCursorMove={sendCursor}
                readOnly={!canEditDiagram}
              />
            </div>
          </div>

          {canEditDiagram && (
            <div className="hidden w-80 shrink-0 border-l xl:flex">
              <PropertiesPanel />
            </div>
          )}
        </div>

        {canEditDiagram && (
          <Dialog open={paletteOpen} onOpenChange={setPaletteOpen}>
            <DialogContent
              hideClose
              aria-describedby={undefined}
              className="left-0 top-0 h-full w-[300px] max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-y-0 border-l-0 p-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left"
            >
              <DialogTitle className="sr-only">Paleta de nodos</DialogTitle>
              <DiagramPalette />
            </DialogContent>
          </Dialog>
        )}

        {canEditDiagram && (
          <Dialog open={propertiesOpen} onOpenChange={setPropertiesOpen}>
            <DialogContent
              hideClose
              aria-describedby={undefined}
              className="right-0 top-0 h-full w-[340px] max-w-[90vw] translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 p-0 data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right"
            >
              <DialogTitle className="sr-only">Propiedades</DialogTitle>
              <PropertiesPanel onClose={() => setPropertiesOpen(false)} />
            </DialogContent>
          </Dialog>
        )}
      </ReactFlowProvider>

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        diagramName={diagramName}
        availableFormats={availableFormats}
        onPreview={handlePreview}
        onExport={handleExport}
      />

      <ExportDialog
        open={auditOpen}
        onOpenChange={setAuditOpen}
        diagramName={diagramName}
        availableFormats={["review"]}
        onPreview={handlePreview}
        onExport={handleExport}
      />

      <CommentsPanel
        diagramId={collabDiagramId}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        shareToken={shareToken ?? null}
        canComment={canCommentDiagram}
        canManageComments={canManageComments}
      />
      <ShareDialog
        diagramId={collabDiagramId}
        diagramName={diagramName}
        open={shareOpen}
        onOpenChange={setShareOpen}
      />
      <VersionHistoryDialog
        diagramId={collabDiagramId}
        open={versionsOpen}
        onOpenChange={setVersionsOpen}
        onRestored={() => {
          setReloadKey((key) => key + 1)
          void restore()
        }}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null)
        }}
        title={pendingAction ? CONFIRMATIONS[pendingAction].title : ""}
        description={pendingAction ? CONFIRMATIONS[pendingAction].description : ""}
        confirmLabel={pendingAction ? CONFIRMATIONS[pendingAction].label : "Continuar"}
        onConfirm={confirmPending}
      />
    </div>
  )
}
