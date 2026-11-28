import { applyEdgeChanges, applyNodeChanges, type Connection, type EdgeChange, type NodeChange, type Viewport } from "@xyflow/react"
import { create } from "zustand"

import { ApiError } from "@/lib/api/client"
import { apiErrorMessage, getDiagram, updateDiagram, type Credentials } from "@/lib/api"
import { canEdit, updateSharedDiagram, type ShareRole } from "@/lib/api/collaboration"
import type { DiagramUpdateRequest } from "@/lib/api/types"
import { getNodeDefinition } from "@/features/diagram/catalog"
import { toBackendDiagramType } from "@/features/diagram/backendMapper"
import {
  tryGetCloudServiceDefinition,
} from "@/features/diagram/cloud/catalog"
import {
  buildCloudSummary,
  createCloudEdge,
  createCloudNode,
  getCloudStatusFromProperties,
  type CreateCloudNodeOptions,
} from "@/features/diagram/cloud/factories"
import { setGroupCollapsed } from "@/features/diagram/cloud/groups"
import { validateCloudConnection } from "@/features/diagram/cloud/validation"
import { convertErdDataType } from "@/features/diagram/database/dataTypes"
import { createErdEdge } from "@/features/diagram/database/factories"
import { autoLayoutErd } from "@/features/diagram/database/layout"
import {
  appendErdColumn,
  repairErdRelations,
  resolveErdRelationColumns,
} from "@/features/diagram/database/relationColumns"
import type { ErdEngine } from "@/features/diagram/database/types"
import {
  createEdge,
  createNode,
} from "@/features/diagram/factories"
import {
  canRedo,
  canUndo,
  createHistory,
  recordChange,
  redoHistory,
  undoHistory,
  withPresent,
  type HistoryState,
} from "@/features/diagram/history"
import {
  createEmptyDiagramDocument,
  parseDiagram,
  parseDiagramForImport,
  serializeDiagram,
  storageKey,
  stringifyDiagram,
} from "@/features/diagram/serialization"
import type {
  DiagramEdge,
  CloudNodeSize,
  DiagramEdgeData,
  DiagramEngineType,
  DiagramNode,
  DiagramNodeData,
  DiagramNodeKind,
  DiagramSnapshot,
  PersistedDiagram,
  RelationKind,
} from "@/features/diagram/types"
import { createUmlEdge } from "@/features/diagram/uml/factories"
import { isRelationAllowed, validateConnection, validateDiagram } from "@/features/diagram/validation"

const DEFAULT_RELATION: Record<DiagramEngineType, RelationKind> = {
  SOFTWARE_ARCHITECTURE: "flow",
  UML_CLASS: "association",
  MIND_MAP: "mindMap",
  GENERIC: "flow",
  CLOUD_INFRASTRUCTURE: "https",
  DATABASE_ERD: "oneToMany",
}

function repairLoadedSnapshot(snapshot: DiagramSnapshot, engine: DiagramEngineType) {
  return engine === "DATABASE_ERD" ? repairErdRelations(snapshot) : { snapshot, repaired: 0 }
}

function repairMessage(repaired: number, fallback: string): string {
  return repaired > 0
    ? `Se completaron ${repaired} relación(es) ERD sin columnas válidas.`
    : fallback
}

type SaveStatus = "idle" | "saving" | "saved" | "error"

const CONFLICT_MESSAGE =
  "Otro usuario guardó cambios después de que los cargaras. Recarga o restaura una versión antes de volver a guardar."
const NO_EDIT_PERMISSION_MESSAGE =
  "Tu rol en este enlace compartido no permite guardar cambios."

function saveErrorPatch(
  error: unknown,
  savedAt: string | null,
): Pick<DiagramStoreState, "savedAt" | "isDirty" | "saveStatus" | "saveError" | "statusMessage"> {
  const message =
    error instanceof ApiError && error.status === 409 ? CONFLICT_MESSAGE : apiErrorMessage(error)
  return {
    savedAt,
    isDirty: true,
    saveStatus: "error",
    saveError: message,
    statusMessage: `Error al guardar: ${message}`,
  }
}

interface InitializeOptions {
  document?: PersistedDiagram | null
  remoteId?: string | null
  version?: number | null
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

interface DiagramStoreState {
  diagramId: string | null
  remoteId: string | null
  apiCredentials: Credentials | null
  engine: DiagramEngineType
  name: string
  history: HistoryState<DiagramSnapshot>
  hasCustomViewport: boolean
  createdAt: string
  savedAt: string | null
  version: number | null
  shareToken: string | null
  shareRole: ShareRole | null
  isDirty: boolean
  saveStatus: SaveStatus
  saveError: string | null
  statusMessage: string | null
  dragStartSnapshot: DiagramSnapshot | null
  erdEngine: ErdEngine
  isExporting: boolean
  exportSelection: { nodeIds: string[]; edgeIds: string[] } | null

  initialize: (id: string, engine: DiagramEngineType, name: string, options?: InitializeOptions) => void
  setShareContext: (token: string | null, role: ShareRole | null) => void
  setApiCredentials: (credentials: Credentials | null) => void
  cacheLocally: () => void
  setErdEngine: (engine: ErdEngine) => void
  applyErdLayout: () => void
  focusNode: (id: string) => void
  setName: (name: string) => void
  loadTemplate: (snapshot: DiagramSnapshot, message?: string) => void
  onNodesChange: (changes: NodeChange<DiagramNode>[]) => void
  onEdgesChange: (changes: EdgeChange<DiagramEdge>[]) => void
  startNodeDrag: () => void
  onConnect: (connection: Connection) => void
  addNode: (kind: DiagramNodeKind, position: { x: number; y: number }) => void
  addCloudNode: (
    serviceId: string,
    position: { x: number; y: number },
    options?: CreateCloudNodeOptions,
  ) => void
  updateNodeData: (id: string, patch: Partial<DiagramNodeData>) => void
  updateCloudProperties: (
    id: string,
    properties: Record<string, string | number | boolean | string[]>,
  ) => void
  updateNodeSize: (id: string, size: CloudNodeSize) => void
  setGroupCollapsed: (id: string, collapsed: boolean) => void
  updateEdgeData: (id: string, patch: Partial<DiagramEdgeData>) => void
  setViewport: (viewport: Viewport) => void
  deleteSelection: () => void
  undo: () => void
  redo: () => void
  save: () => Promise<boolean>
  restore: () => Promise<boolean>
  importDiagram: (raw: string) => boolean
  applyRemoteSnapshot: (raw: string, remoteVersion?: number | null) => boolean
  exportDiagram: () => string
  /** Temporarily clears selection so exports never include editor highlights. */
  beginExport: () => void
  endExport: () => void
  clearStatus: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

export const useDiagramStore = create<DiagramStoreState>((set, get) => ({
  diagramId: null,
  remoteId: null,
  apiCredentials: null,
  engine: "GENERIC",
  name: "Diagrama sin título",
  history: createHistory(createEmptyDiagramDocument("new", "GENERIC", "Diagrama sin título").snapshot),
  hasCustomViewport: false,
  createdAt: new Date().toISOString(),
  savedAt: null,
  version: null,
  shareToken: null,
  shareRole: null,
  isDirty: false,
  saveStatus: "idle",
  saveError: null,
  statusMessage: null,
  dragStartSnapshot: null,
  erdEngine: "POSTGRESQL",
  isExporting: false,
  exportSelection: null,

  initialize: (id, engine, name, options) => {
    const state = get()
    if (
      state.diagramId === id &&
      state.engine === engine &&
      state.remoteId === (options?.remoteId ?? null) &&
      state.version === (options?.version ?? null)
    ) {
      return
    }

    const provided = options?.document ?? null
    const persisted =
      provided ?? (options?.remoteId ? null : parseDiagram(readStorage(storageKey(id))))
    const usable = persisted?.engine === engine ? persisted : null
    const initialSnapshot =
      usable?.snapshot ?? createEmptyDiagramDocument(id, engine, name).snapshot
    const loaded = repairLoadedSnapshot(initialSnapshot, engine)
    const snapshot = loaded.snapshot
    const erdEngine =
      engine === "DATABASE_ERD"
        ? usable?.metadata?.erdEngine ??
          snapshot.nodes.find((node) => node.data.erd)?.data.erd?.engine ??
          "POSTGRESQL"
        : state.erdEngine
    const now = new Date().toISOString()

    if (usable && options?.remoteId) {
      writeStorage(storageKey(id), stringifyDiagram(usable))
    }

    set({
      diagramId: id,
      remoteId: options?.remoteId ?? null,
      engine,
      erdEngine,
      name: usable?.name ?? name,
      createdAt: usable?.createdAt || now,
      history: createHistory(snapshot),
      hasCustomViewport: snapshot.viewport !== null,
      savedAt: usable?.savedAt ?? null,
      version: options?.version ?? null,
      isDirty: false,
      saveStatus: "idle",
      saveError: null,
      statusMessage: repairMessage(
        loaded.repaired,
        usable
          ? options?.remoteId
            ? "Diagrama restaurado desde la API."
            : "Diagrama restaurado desde el guardado local."
          : "Diagrama nuevo. El lienzo está vacío.",
      ),
      dragStartSnapshot: null,
    })
  },

  setShareContext: (token, role) => set({ shareToken: token, shareRole: role }),

  setApiCredentials: (credentials) => set({ apiCredentials: credentials }),

  cacheLocally: () => {
    const state = get()
    if (!state.diagramId) return
    const document = serializeDiagram(
      state.diagramId,
      state.engine,
      state.name,
      state.history.present,
      state.engine === "DATABASE_ERD" ? { erdEngine: state.erdEngine } : undefined,
      { createdAt: state.createdAt },
    )
    writeStorage(storageKey(state.diagramId), stringifyDiagram(document))
  },

  setErdEngine: (engine) => {
    const state = get()
    if (state.engine !== "DATABASE_ERD" || state.erdEngine === engine) return
    const previous = state.erdEngine
    const present = state.history.present
    const nodes = present.nodes.map((node) => {
      if (!node.data.erd) return node
      const model = node.data.erd
      return {
        ...node,
        data: {
          ...node.data,
          erd: {
            ...model,
            engine,
            columns: model.columns.map((column) => ({
              ...column,
              dataType: convertErdDataType(column.dataType, previous, engine),
            })),
          },
        },
      }
    })
    set({
      erdEngine: engine,
      history: recordChange(state.history, present, { ...present, nodes }),
      isDirty: true,
      statusMessage: `Motor ERD cambiado. Revisa los tipos de datos.`,
    })
  },

  applyErdLayout: () => {
    const state = get()
    if (state.engine !== "DATABASE_ERD") return
    const present = state.history.present
    set({
      history: recordChange(state.history, present, autoLayoutErd(present)),
      isDirty: true,
      statusMessage: "Diseño ERD reorganizado por esquema.",
    })
  },

  focusNode: (id) => {
    const state = get()
    const present = state.history.present
    const nodes = present.nodes.map((node) => ({ ...node, selected: node.id === id }))
    const edges = present.edges.map((edge) => ({ ...edge, selected: false }))
    set({
      history: withPresent(state.history, { ...present, nodes, edges }),
      statusMessage: null,
    })
  },

  setName: (name) => set({ name, isDirty: true }),

  loadTemplate: (snapshot, message = "Plantilla cargada.") => {
    const state = get()
    set({
      history: recordChange(state.history, state.history.present, snapshot),
      hasCustomViewport: false,
      isDirty: true,
      dragStartSnapshot: null,
      statusMessage: message,
    })
  },

  onNodesChange: (changes) => {
    const state = get()
    const present = state.history.present
    const dragging = changes.some((change) => change.type === "position" && change.dragging === true)
    const dragEnded = changes.some((change) => change.type === "position" && change.dragging === false)
    const structural = changes.some((change) => change.type === "remove" || change.type === "add")

    const nodes = applyNodeChanges(changes, present.nodes)
    let history = withPresent(state.history, { ...present, nodes })

    if (structural || dragEnded) {
      const before = dragEnded && state.dragStartSnapshot ? state.dragStartSnapshot : present
      history = recordChange(state.history, before, history.present)
    }

    set({
      history,
      isDirty: state.isDirty || dragging || structural || dragEnded,
      dragStartSnapshot: dragEnded ? null : state.dragStartSnapshot,
    })
  },

  onEdgesChange: (changes) => {
    const state = get()
    const present = state.history.present
    const structural = changes.some((change) => change.type === "remove" || change.type === "add")
    const edges = applyEdgeChanges(changes, present.edges)
    let history = withPresent(state.history, { ...present, edges })

    if (structural) history = recordChange(state.history, present, history.present)
    set({ history, isDirty: state.isDirty || structural })
  },

  startNodeDrag: () => set({ dragStartSnapshot: get().history.present }),

  onConnect: (connection) => {
    const state = get()
    const present = state.history.present
    const relation = DEFAULT_RELATION[state.engine]
    const error = validateConnection(connection, present.nodes, present.edges, state.engine, relation)
    if (error) {
      set({ statusMessage: error })
      return
    }
    let nodes = present.nodes
    let edge: DiagramEdge
    if (state.engine === "DATABASE_ERD") {
      const sourceModel = nodes.find((node) => node.id === connection.source)?.data.erd
      const targetModel = nodes.find((node) => node.id === connection.target)?.data.erd
      const columns = resolveErdRelationColumns(sourceModel, targetModel)
      edge = createErdEdge(connection, "oneToMany", {
        sourceColumnId: columns.sourceColumnId,
        targetColumnId: columns.targetColumnId,
      })
      nodes = appendErdColumn(nodes, connection.source, columns.sourceColumn)
      nodes = appendErdColumn(nodes, connection.target, columns.targetColumn)
    } else {
      edge =
        state.engine === "CLOUD_INFRASTRUCTURE"
          ? createCloudEdge(connection, relation)
          : state.engine === "UML_CLASS"
            ? createUmlEdge(connection, relation as "association")
            : createEdge(connection, relation)
    }
    const next = { ...present, nodes, edges: [...present.edges, edge] }
    set({
      history: recordChange(state.history, present, next),
      isDirty: true,
      statusMessage: null,
    })
  },

  addNode: (kind, position) => {
    const state = get()
    const definition = getNodeDefinition(kind)
    if (definition.engine !== state.engine) {
      set({ statusMessage: `El nodo ${definition.label} no pertenece a este diagrama.` })
      return
    }
    const present = state.history.present
    const next = { ...present, nodes: [...present.nodes, createNode(kind, position)] }
    set({
      history: recordChange(state.history, present, next),
      isDirty: true,
      statusMessage: null,
    })
  },

  addCloudNode: (serviceId, position, options) => {
    const state = get()
    if (state.engine !== "CLOUD_INFRASTRUCTURE") {
      set({ statusMessage: "Los recursos cloud solo se pueden agregar a un diagrama de infraestructura." })
      return
    }
    try {
      const present = state.history.present
      const node = createCloudNode(serviceId, position, options)
      const next = { ...present, nodes: [...present.nodes, node] }
      set({
        history: recordChange(state.history, present, next),
        isDirty: true,
        statusMessage: null,
      })
    } catch {
      set({ statusMessage: `Service ID no válido: ${serviceId}` })
    }
  },

  updateNodeData: (id, patch) => {
    const state = get()
    const present = state.history.present
    const nodes = present.nodes.map((node) =>
      node.id === id ? { ...node, data: { ...node.data, ...patch } } : node,
    )
    set({
      history: recordChange(state.history, present, { ...present, nodes }),
      isDirty: true,
    })
  },

  updateCloudProperties: (id, properties) => {
    const state = get()
    const present = state.history.present
    const nodes = present.nodes.map((node) => {
      if (node.id !== id) return node
      const merged = { ...node.data.properties, ...properties }
      const definition = tryGetCloudServiceDefinition(node.data.serviceId)
      return {
        ...node,
        data: {
          ...node.data,
          properties: merged,
          summary: definition ? buildCloudSummary(definition, merged) : node.data.summary,
          status: getCloudStatusFromProperties(merged),
        },
      }
    })
    set({
      history: recordChange(state.history, present, { ...present, nodes }),
      isDirty: true,
    })
  },

  updateNodeSize: (id, size) => {
    const state = get()
    const present = state.history.present
    const nodes = present.nodes.map((node) =>
      node.id === id
        ? {
            ...node,
            style: { ...node.style, width: size.width, height: size.height },
            data: { ...node.data, size },
          }
        : node,
    )
    set({
      history: recordChange(state.history, present, { ...present, nodes }),
      isDirty: true,
    })
  },

  setGroupCollapsed: (id, collapsed) => {
    const state = get()
    const present = state.history.present
    const nodes = setGroupCollapsed(present.nodes, id, collapsed)
    set({
      history: recordChange(state.history, present, { ...present, nodes }),
      isDirty: true,
    })
  },

  updateEdgeData: (id, patch) => {
    const state = get()
    if (patch.relation && !isRelationAllowed(patch.relation, state.engine)) {
      set({ statusMessage: "Esa relación no es válida para este diagrama." })
      return
    }
    const present = state.history.present

    if (state.engine === "CLOUD_INFRASTRUCTURE" && patch.relation) {
      const edge = present.edges.find((item) => item.id === id)
      if (!edge) return
      const error = validateCloudConnection(
        {
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
        },
        present.nodes,
        present.edges.filter((item) => item.id !== id),
        patch.relation,
      )
      if (error) {
        set({ statusMessage: error })
        return
      }
    }
    const edges = present.edges.map((edge) =>
      edge.id === id ? { ...edge, data: { ...edge.data!, ...patch } } : edge,
    )
    set({
      history: recordChange(state.history, present, { ...present, edges }),
      isDirty: true,
      statusMessage: patch.relation ? null : state.statusMessage,
    })
  },

  setViewport: (viewport) =>
    set((state) => ({
      history: withPresent(state.history, { ...state.history.present, viewport }),
      hasCustomViewport: true,
      isDirty: true,
    })),

  deleteSelection: () => {
    const state = get()
    const present = state.history.present
    const selectedNodeIds = new Set(
      present.nodes.filter((node) => node.selected).map((node) => node.id),
    )
    const selectedEdgeIds = new Set(
      present.edges.filter((edge) => edge.selected).map((edge) => edge.id),
    )
    if (selectedNodeIds.size === 0 && selectedEdgeIds.size === 0) {
      set({ statusMessage: "Selecciona uno o varios elementos para eliminarlos." })
      return
    }

    const nodes = present.nodes.filter((node) => !selectedNodeIds.has(node.id))
    const edges = present.edges.filter(
      (edge) =>
        !selectedEdgeIds.has(edge.id) &&
        !selectedNodeIds.has(edge.source) &&
        !selectedNodeIds.has(edge.target),
    )
    set({
      history: recordChange(state.history, present, { ...present, nodes, edges }),
      isDirty: true,
      statusMessage: null,
    })
  },

  undo: () => {
    const state = get()
    if (!canUndo(state.history)) return
    set({ history: undoHistory(state.history), isDirty: true, statusMessage: null })
  },

  redo: () => {
    const state = get()
    if (!canRedo(state.history)) return
    set({ history: redoHistory(state.history), isDirty: true, statusMessage: null })
  },

  save: async () => {
    const state = get()
    const errors = validateDiagram(state.history.present, state.engine)
    if (errors.length > 0) {
      const message = `No se pudo guardar: ${errors[0]}`
      set({ statusMessage: message, saveStatus: "error", saveError: message })
      return false
    }
    if (!state.diagramId) {
      const message = "No se pudo guardar: falta el identificador del diagrama."
      set({ statusMessage: message, saveStatus: "error", saveError: message })
      return false
    }

    const document = serializeDiagram(
      state.diagramId,
      state.engine,
      state.name,
      state.history.present,
      state.engine === "DATABASE_ERD" ? { erdEngine: state.erdEngine } : undefined,
      { createdAt: state.createdAt },
    )
    const raw = stringifyDiagram(document)
    const localOk = writeStorage(storageKey(state.diagramId), raw)
    const payload: DiagramUpdateRequest = {
      name: document.name,
      type: toBackendDiagramType(state.engine),
      content: raw,
      schemaVersion: document.schemaVersion,
      expectedVersion: state.version,
    }

    // A share link always takes precedence over the owner's session credentials.
    if (state.remoteId && state.shareToken) {
      if (!canEdit(state.shareRole)) {
        set({
          saveStatus: "error",
          saveError: NO_EDIT_PERMISSION_MESSAGE,
          statusMessage: NO_EDIT_PERMISSION_MESSAGE,
          isDirty: true,
        })
        return false
      }
      set({ saveStatus: "saving", saveError: null })
      try {
        const response = await updateSharedDiagram(state.shareToken, payload)
        set({
          savedAt: document.savedAt,
          version: response.version,
          isDirty: false,
          saveStatus: "saved",
          saveError: null,
          statusMessage: "Diagrama guardado en la API.",
        })
        return true
      } catch (error) {
        set(saveErrorPatch(error, localOk ? document.savedAt : null))
        return false
      }
    }

    if (state.remoteId && state.apiCredentials) {
      set({ saveStatus: "saving", saveError: null })
      try {
        const response = await updateDiagram(state.apiCredentials, state.remoteId, payload)
        set({
          savedAt: document.savedAt,
          version: response.version,
          isDirty: false,
          saveStatus: "saved",
          saveError: null,
          statusMessage: "Diagrama guardado en la API.",
        })
        return true
      } catch (error) {
        set(saveErrorPatch(error, localOk ? document.savedAt : null))
        return false
      }
    }

    set({
      savedAt: localOk ? document.savedAt : null,
      isDirty: !localOk,
      saveStatus: localOk ? "saved" : "error",
      saveError: localOk ? null : "No se pudo acceder al almacenamiento local.",
      statusMessage: localOk
        ? "Diagrama guardado en este navegador."
        : "No se pudo acceder al almacenamiento local.",
    })
    return localOk
  },

  restore: async () => {
    const state = get()
    if (!state.diagramId) return false

    if (state.remoteId && state.apiCredentials) {
      try {
        const response = await getDiagram(state.apiCredentials, state.remoteId)
        const persisted = parseDiagram(response.content)
        if (!persisted || persisted.engine !== state.engine) {
          set({
            statusMessage: "La versión guardada en la API no es compatible con este diagrama.",
            saveStatus: "error",
            saveError: "Documento incompatible",
          })
          return false
        }
        const loaded = repairLoadedSnapshot(persisted.snapshot, state.engine)
        set({
          name: persisted.name,
          createdAt: persisted.createdAt || state.createdAt,
          erdEngine: persisted.metadata?.erdEngine ?? state.erdEngine,
          history: createHistory(loaded.snapshot),
          hasCustomViewport: loaded.snapshot.viewport !== null,
          savedAt: persisted.savedAt,
          version: response.version,
          isDirty: false,
          saveStatus: "saved",
          saveError: null,
          statusMessage: repairMessage(loaded.repaired, "Diagrama restaurado desde la API."),
        })
        return true
      } catch (error) {
        const message = apiErrorMessage(error)
        set({ statusMessage: `No se pudo restaurar: ${message}`, saveStatus: "error", saveError: message })
        return false
      }
    }

    const persisted = parseDiagram(readStorage(storageKey(state.diagramId)))
    if (!persisted) {
      set({ statusMessage: "No hay una versión guardada para este diagrama." })
      return false
    }
    if (persisted.engine !== state.engine) {
      set({ statusMessage: "La versión guardada corresponde a otro tipo de diagrama." })
      return false
    }
    const loaded = repairLoadedSnapshot(persisted.snapshot, state.engine)
    set({
      name: persisted.name,
      createdAt: persisted.createdAt || state.createdAt,
      erdEngine: persisted.metadata?.erdEngine ?? state.erdEngine,
      history: createHistory(loaded.snapshot),
      hasCustomViewport: loaded.snapshot.viewport !== null,
      savedAt: persisted.savedAt,
      isDirty: false,
      saveStatus: "saved",
      saveError: null,
      statusMessage: repairMessage(loaded.repaired, "Diagrama restaurado desde el guardado local."),
    })
    return true
  },

  importDiagram: (raw) => {
    const state = get()
    const { document: persisted, errors } = parseDiagramForImport(raw)
    if (!persisted) {
      set({
        statusMessage: `Diagrama inválido: ${errors[0] ?? "El archivo no contiene un diagrama válido."}`,
        saveStatus: "error",
        saveError: errors[0] ?? "Importación inválida",
      })
      return false
    }
    if (persisted.engine !== state.engine) {
      const message = "El archivo corresponde a otro tipo de diagrama."
      set({ statusMessage: message, saveStatus: "error", saveError: message })
      return false
    }
    const loaded = repairLoadedSnapshot(persisted.snapshot, state.engine)
    const validationErrors = validateDiagram(loaded.snapshot, state.engine)
    if (validationErrors.length > 0) {
      set({
        statusMessage: `Diagrama inválido: ${validationErrors[0]}`,
        saveStatus: "error",
        saveError: validationErrors[0],
      })
      return false
    }
    set({
      name: persisted.name,
      createdAt: persisted.createdAt || state.createdAt,
      erdEngine: persisted.metadata?.erdEngine ?? state.erdEngine,
      history: createHistory(loaded.snapshot),
      hasCustomViewport: loaded.snapshot.viewport !== null,
      savedAt: null,
      isDirty: true,
      saveStatus: "idle",
      saveError: null,
      statusMessage: repairMessage(loaded.repaired, "Diagrama importado. Los cambios se guardarán automáticamente."),
    })
    return true
  },

  applyRemoteSnapshot: (raw, remoteVersion) => {
    const state = get()
    const { document: persisted, errors } = parseDiagramForImport(raw)
    if (!persisted) {
      set({
        statusMessage: `Cambio remoto inválido: ${errors[0] ?? "El contenido no es un diagrama válido."}`,
      })
      return false
    }
    if (persisted.engine !== state.engine) {
      const message = "El cambio recibido corresponde a otro tipo de diagrama."
      set({ statusMessage: message })
      return false
    }
    const loaded = repairLoadedSnapshot(persisted.snapshot, state.engine)
    const validationErrors = validateDiagram(loaded.snapshot, state.engine)
    if (validationErrors.length > 0) {
      set({ statusMessage: `Cambio remoto inválido: ${validationErrors[0]}` })
      return false
    }
    set({
      name: persisted.name,
      createdAt: persisted.createdAt || state.createdAt,
      erdEngine: persisted.metadata?.erdEngine ?? state.erdEngine,
      history: createHistory(loaded.snapshot),
      hasCustomViewport: loaded.snapshot.viewport !== null,
      isDirty: false,
      saveStatus: "saved",
      saveError: null,
      statusMessage: "Cambios recibidos de otro participante.",
      version: remoteVersion ?? state.version,
    })
    return true
  },

  exportDiagram: () => {
    const state = get()
    if (!state.diagramId) return ""
    return stringifyDiagram(
      serializeDiagram(
        state.diagramId,
        state.engine,
        state.name,
        state.history.present,
        state.engine === "DATABASE_ERD" ? { erdEngine: state.erdEngine } : undefined,
        { createdAt: state.createdAt },
      ),
    )
  },

  beginExport: () => {
    const state = get()
    if (state.isExporting) return
    const present = state.history.present
    set({
      isExporting: true,
      exportSelection: {
        nodeIds: present.nodes.filter((node) => node.selected).map((node) => node.id),
        edgeIds: present.edges.filter((edge) => edge.selected).map((edge) => edge.id),
      },
      history: withPresent(state.history, {
        ...present,
        nodes: present.nodes.map((node) => (node.selected ? { ...node, selected: false } : node)),
        edges: present.edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
      }),
    })
  },

  endExport: () => {
    const state = get()
    if (!state.isExporting) return
    const selection = state.exportSelection
    const present = state.history.present

    if (selection) {
      const nodeIds = new Set(selection.nodeIds)
      const edgeIds = new Set(selection.edgeIds)
      set({
        history: withPresent(state.history, {
          ...present,
          nodes: present.nodes.map((node) => ({ ...node, selected: nodeIds.has(node.id) })),
          edges: present.edges.map((edge) => ({ ...edge, selected: edgeIds.has(edge.id) })),
        }),
        exportSelection: null,
      })
    } else {
      set({ exportSelection: null })
    }
    // Clearing the flag in a second set keeps the autosave subscription from firing twice.
    set({ isExporting: false })
  },

  clearStatus: () => set({ statusMessage: null }),
  canUndo: () => canUndo(get().history),
  canRedo: () => canRedo(get().history),
}))
