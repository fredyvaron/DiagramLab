import { useCallback, useEffect, useRef, type ComponentProps } from "react"
import {
  Background,
  BackgroundVariant,
  Controls,
  getNodesBounds,
  MiniMap,
  ReactFlow,
  useReactFlow,
  useViewport,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react"

import { CursorOverlay } from "@/components/diagram/collab/CursorOverlay"
import { EdgeMarkers } from "@/components/diagram/edges/EdgeMarkers"
import { clientToFlow } from "@/features/diagram/collab/cursorCoordinates"
import { diagramEdgeTypes } from "@/features/diagram/edgeTypes"
import { isNodeKind } from "@/features/diagram/catalog"
import { CLOUD_SERVICE_MIME, LEGACY_NODE_MIME, parseCloudDragPayload } from "@/features/diagram/cloud/dnd"
import { diagramNodeTypes } from "@/features/diagram/nodeTypes"
import type { DiagramEdge, DiagramNode } from "@/features/diagram/types"
import { useDiagramStore } from "@/store/diagramStore"

type CollabCursors = ComponentProps<typeof CursorOverlay>["cursors"]

interface DiagramCanvasProps {
  showGrid: boolean
  panMode: boolean
  cursors?: CollabCursors
  onCursorMove?: (x: number, y: number) => void
  readOnly?: boolean
}

type SelectableItem = { id: string; selected?: boolean }

function sameIgnoringSelection(before: SelectableItem, after: SelectableItem): boolean {
  if (before.id !== after.id) return false
  const previous = before as unknown as Record<string, unknown>
  const current = after as unknown as Record<string, unknown>
  const keys = Object.keys(previous)
  if (keys.length !== Object.keys(current).length) return false
  return keys.every((key) => key === "selected" || previous[key] === current[key])
}

function onlySelectionChanged<T extends SelectableItem>(before: T[], after: T[]): boolean {
  return before.length === after.length && before.every((item, index) => sameIgnoringSelection(item, after[index]))
}

export function DiagramCanvas({
  showGrid,
  panMode,
  cursors,
  onCursorMove,
  readOnly = false,
}: DiagramCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasSelectionRef = useRef(false)
  const { screenToFlowPosition, setCenter, getNode } = useReactFlow<DiagramNode, DiagramEdge>()
  const liveViewport = useViewport()

  const engine = useDiagramStore((state) => state.engine)
  const nodes = useDiagramStore((state) => state.history.present.nodes)
  const edges = useDiagramStore((state) => state.history.present.edges)
  const viewport = useDiagramStore((state) => state.history.present.viewport)
  const hasCustomViewport = useDiagramStore((state) => state.hasCustomViewport)
  const statusMessage = useDiagramStore((state) => state.statusMessage)

  const onNodesChange = useDiagramStore((state) => state.onNodesChange)
  const onEdgesChange = useDiagramStore((state) => state.onEdgesChange)
  const onConnect = useDiagramStore((state) => state.onConnect)
  const startNodeDrag = useDiagramStore((state) => state.startNodeDrag)
  const setViewport = useDiagramStore((state) => state.setViewport)
  const addNode = useDiagramStore((state) => state.addNode)
  const addCloudNode = useDiagramStore((state) => state.addCloudNode)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)
  const clearStatus = useDiagramStore((state) => state.clearStatus)

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      if (readOnly) return
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })

      const serviceId = parseCloudDragPayload(event.dataTransfer.getData(CLOUD_SERVICE_MIME))
      if (serviceId) {
        addCloudNode(serviceId, position)
        return
      }

      const kind = event.dataTransfer.getData(LEGACY_NODE_MIME)
      if (!isNodeKind(kind)) return
      addNode(kind, position)
    },
    [addCloudNode, addNode, readOnly, screenToFlowPosition],
  )

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!onCursorMove) return
      const target = event.target as Element | null
      if (target?.closest("input, textarea, select, [contenteditable]")) return
      const bounds = wrapperRef.current?.getBoundingClientRect()
      if (!bounds) return
      const position = clientToFlow(event.clientX, event.clientY, bounds, liveViewport)
      if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return
      onCursorMove(position.x, position.y)
    },
    [liveViewport, onCursorMove],
  )

  const handleNodesChange = useCallback(
    (changes: NodeChange<DiagramNode>[]) => {
      const allowed = readOnly
        ? changes.filter((change) => change.type === "select" || change.type === "dimensions")
        : changes
      if (allowed.some((change) => change.type === "select")) canvasSelectionRef.current = true
      if (allowed.length === 0) return
      onNodesChange(allowed)
    },
    [onNodesChange, readOnly],
  )

  const handleEdgesChange = useCallback(
    (changes: EdgeChange<DiagramEdge>[]) => {
      const allowed = readOnly ? changes.filter((change) => change.type === "select") : changes
      if (allowed.length === 0) return
      onEdgesChange(allowed)
    },
    [onEdgesChange, readOnly],
  )

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Delete" && event.key !== "Backspace") return
      const target = event.target as HTMLElement | null
      if (
        target?.isContentEditable ||
        (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return
      }
      if (readOnly) return
      event.preventDefault()
      deleteSelection()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [deleteSelection, readOnly])

  /*
   * The ERD panel calls the store's focusNode(), which only changes selection flags.
   * When that happens outside a React Flow select event, move the camera to the node.
   */
  useEffect(() => {
    return useDiagramStore.subscribe((state, previous) => {
      const cameFromCanvas = canvasSelectionRef.current
      canvasSelectionRef.current = false

      if (cameFromCanvas || state.isExporting || state.isDirty !== previous.isDirty) return
      const snapshot = state.history.present
      const previousSnapshot = previous.history.present
      if (snapshot.viewport !== previousSnapshot.viewport) return
      if (!onlySelectionChanged(previousSnapshot.nodes, snapshot.nodes)) return
      if (!onlySelectionChanged(previousSnapshot.edges, snapshot.edges)) return

      const focusedId = snapshot.nodes.find((node) => node.selected)?.id
      if (!focusedId) return
      const target = getNode(focusedId)
      if (!target) return

      const bounds = getNodesBounds([target])
      const width = bounds.width || target.measured?.width || 200
      const height = bounds.height || target.measured?.height || 120
      const availableWidth = wrapperRef.current?.clientWidth ?? 800
      const availableHeight = wrapperRef.current?.clientHeight ?? 600
      const zoom = Math.max(
        0.4,
        Math.min(1.25, availableWidth / (width + 180), availableHeight / (height + 180)),
      )
      setCenter(bounds.x + width / 2, bounds.y + height / 2, { zoom, duration: 400 })
    })
  }, [getNode, getNodesBounds, setCenter])

  useEffect(() => {
    if (!statusMessage) return
    const timeout = window.setTimeout(clearStatus, 4200)
    return () => window.clearTimeout(timeout)
  }, [statusMessage, clearStatus])

  const selectedNodes = nodes.filter((node) => node.selected).length
  const selectedEdges = edges.filter((edge) => edge.selected).length

  return (
    <div
      ref={wrapperRef}
      data-diagram-canvas
      className="relative h-full w-full bg-background"
      onPointerMove={handlePointerMove}
      onDrop={onDrop}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = readOnly ? "none" : "copy"
      }}
    >
      <ReactFlow
        key={engine}
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={readOnly ? undefined : onConnect}
        onNodeDragStart={readOnly ? undefined : startNodeDrag}
        onMoveEnd={(_, nextViewport) => setViewport(nextViewport)}
        nodeTypes={diagramNodeTypes}
        edgeTypes={diagramEdgeTypes}
        defaultViewport={viewport ?? { x: 0, y: 0, zoom: 1 }}
        fitView={!hasCustomViewport}
        fitViewOptions={{ padding: 0.25 }}
        panOnDrag={panMode}
        selectionOnDrag={!panMode}
        panOnScroll
        multiSelectionKeyCode={["Meta", "Control"]}
        selectionKeyCode={["Shift"]}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        deleteKeyCode={null}
        connectionLineStyle={{ stroke: "hsl(var(--primary))", strokeWidth: 2 }}
        proOptions={{ hideAttribution: true }}
      >
        <EdgeMarkers />
        {showGrid && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.3}
            color="hsl(var(--primary) / 0.4)"
          />
        )}
        <Controls showInteractive={false} className="!rounded-lg !border !shadow-soft" />
        <MiniMap
          pannable
          zoomable
          className="!rounded-lg !border !shadow-soft"
          nodeColor="hsl(var(--primary) / 0.75)"
          maskColor="hsl(var(--background) / 0.7)"
        />
      </ReactFlow>

      {cursors !== undefined && (
        <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
          <CursorOverlay cursors={cursors} />
        </div>
      )}

      {nodes.length === 0 && edges.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center">
          <div className="rounded-xl border border-dashed border-border bg-card/90 px-7 py-5 text-center shadow-sm backdrop-blur">
            <p className="text-sm font-semibold text-foreground">Comienza a construir tu diagrama</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {readOnly
                ? "Este diagrama no tiene contenido todavía."
                : "Arrastra un componente desde la biblioteca para comenzar"}
            </p>
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-10 max-w-md -translate-x-1/2 rounded-lg border bg-card/95 px-4 py-2 text-center text-xs font-medium text-foreground shadow-soft backdrop-blur">
          {statusMessage}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-4 left-4 rounded-lg border bg-card/90 px-3 py-2 text-[11px] text-muted-foreground shadow-sm backdrop-blur">
        {nodes.length} nodos · {edges.length} conexiones
        {selectedNodes + selectedEdges > 0
          ? ` · ${selectedNodes + selectedEdges} seleccionado(s)`
          : readOnly
            ? " · solo lectura"
            : " · arrastra desde la paleta para agregar"}
      </div>
    </div>
  )
}
