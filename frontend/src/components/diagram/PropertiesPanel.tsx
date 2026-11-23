import { useEffect, useMemo, useState } from "react"
import { Trash2, X } from "lucide-react"

import { CloudPropertiesPanel } from "@/components/diagram/CloudPropertiesPanel"
import { ErdPropertiesPanel } from "@/components/diagram/ErdPropertiesPanel"
import { UmlPropertiesPanel } from "@/components/diagram/UmlPropertiesPanel"
import { ValidationSummary } from "@/components/diagram/ValidationSummary"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { getNodeDefinition, getRelationDefinition, getRelationsForEngine } from "@/features/diagram/catalog"
import { createId } from "@/features/diagram/factories"
import type { DiagramMember } from "@/features/diagram/types"
import { validateDiagram } from "@/features/diagram/validation"
import { useDiagramStore } from "@/store/diagramStore"

interface EditableTextProps {
  value: string
  onCommit: (value: string) => void
  multiline?: boolean
  placeholder?: string
  ariaLabel: string
  className?: string
}

function EditableText({
  value,
  onCommit,
  multiline = false,
  placeholder,
  ariaLabel,
  className,
}: EditableTextProps) {
  const [draft, setDraft] = useState(value)

  useEffect(() => setDraft(value), [value])

  const commit = () => {
    if (draft !== value) onCommit(draft)
  }

  const shared = {
    value: draft,
    placeholder,
    "aria-label": ariaLabel,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.target.value),
    onBlur: commit,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && !multiline) (event.currentTarget as HTMLElement).blur()
    },
    className,
  }

  return multiline ? <Textarea {...shared} /> : <Input {...shared} />
}

function parseMembers(text: string, previous: DiagramMember[]): DiagramMember[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => ({ id: previous[index]?.id ?? createId("member"), text: line }))
}

interface PropertiesPanelProps {
  onClose?: () => void
}

function LegacyPropertiesPanel({ onClose }: PropertiesPanelProps) {
  const engine = useDiagramStore((state) => state.engine)
  const nodes = useDiagramStore((state) => state.history.present.nodes)
  const edges = useDiagramStore((state) => state.history.present.edges)
  const viewport = useDiagramStore((state) => state.history.present.viewport)
  const snapshot = useMemo(() => ({ nodes, edges, viewport }), [nodes, edges, viewport])
  const errors = useMemo(() => validateDiagram(snapshot, engine), [snapshot, engine])

  const updateNodeData = useDiagramStore((state) => state.updateNodeData)
  const updateEdgeData = useDiagramStore((state) => state.updateEdgeData)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)

  const selectedNodes = nodes.filter((node) => node.selected)
  const selectedEdges = edges.filter((edge) => edge.selected)
  const selectedNode = selectedNodes[0]
  const selectedEdge = selectedEdges[0]
  const multiple = selectedNodes.length + selectedEdges.length > 1
  const relations = getRelationsForEngine(engine)

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Propiedades</h2>
          <p className="text-xs text-muted-foreground">Edita el elemento seleccionado</p>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose} aria-label="Cerrar panel">
            <X />
          </Button>
        )}
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {multiple ? (
          <section className="space-y-3">
            <Badge variant="secondary">{selectedNodes.length + selectedEdges.length} elementos</Badge>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Puedes mover varios elementos a la vez arrastrando cualquiera de los seleccionados.
              Mantén <kbd className="rounded border px-1">⌘</kbd> o <kbd className="rounded border px-1">Ctrl</kbd> para ampliar la selección.
            </p>
            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar selección
            </Button>
          </section>
        ) : selectedNode ? (
          <>
            <section className="space-y-2">
              <Label htmlFor="node-label">Nombre</Label>
              <EditableText
                ariaLabel="Nombre del nodo"
                value={selectedNode.data.label}
                onCommit={(label) => updateNodeData(selectedNode.id, { label })}
              />
            </section>

            <section className="space-y-2">
              <p className="text-xs font-medium">Tipo de nodo</p>
              <Badge variant="outline">
                {selectedNode.type ? getNodeDefinition(selectedNode.type).label : "Desconocido"}
              </Badge>
            </section>

            {(selectedNode.data.attributes || selectedNode.data.methods) && (
              <>
                <Separator />
                <section className="space-y-2">
                  <Label htmlFor="node-attributes">Atributos (uno por línea)</Label>
                  <EditableText
                    ariaLabel="Atributos de la clase"
                    multiline
                    value={(selectedNode.data.attributes ?? []).map((member) => member.text).join("\n")}
                    onCommit={(text) =>
                      updateNodeData(selectedNode.id, {
                        attributes: parseMembers(text, selectedNode.data.attributes ?? []),
                      })
                    }
                    className="font-mono text-xs"
                  />
                </section>
                <section className="space-y-2">
                  <Label htmlFor="node-methods">Métodos (uno por línea)</Label>
                  <EditableText
                    ariaLabel="Métodos de la clase"
                    multiline
                    value={(selectedNode.data.methods ?? []).map((member) => member.text).join("\n")}
                    onCommit={(text) =>
                      updateNodeData(selectedNode.id, {
                        methods: parseMembers(text, selectedNode.data.methods ?? []),
                      })
                    }
                    className="font-mono text-xs"
                  />
                </section>
              </>
            )}

            {selectedNode.data.stereotype && (
              <section className="space-y-2">
                <Label htmlFor="node-stereotype">Estereotipo</Label>
                <EditableText
                  ariaLabel="Estereotipo UML"
                  value={selectedNode.data.stereotype}
                  onCommit={(stereotype) => updateNodeData(selectedNode.id, { stereotype })}
                />
              </section>
            )}

            {selectedNode.data.description !== undefined && (
              <section className="space-y-2">
                <Label htmlFor="node-description">Descripción</Label>
                <EditableText
                  ariaLabel="Descripción del nodo"
                  multiline
                  value={selectedNode.data.description ?? ""}
                  onCommit={(description) => updateNodeData(selectedNode.id, { description })}
                />
              </section>
            )}

            <Separator />
            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar nodo
            </Button>
          </>
        ) : selectedEdge ? (
          <>
            <section className="space-y-2">
              <Label htmlFor="edge-relation">Tipo de relación</Label>
              <select
                id="edge-relation"
                aria-label="Tipo de relación"
                value={selectedEdge.data?.relation ?? "flow"}
                onChange={(event) =>
                  updateEdgeData(selectedEdge.id, {
                    relation: event.target.value as (typeof relations)[number]["kind"],
                  })
                }
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {relations.map((relation) => (
                  <option key={relation.kind} value={relation.kind}>
                    {relation.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {getRelationDefinition(selectedEdge.data?.relation ?? "flow").description}
              </p>
            </section>

            <section className="space-y-2">
              <Label htmlFor="edge-label">Etiqueta</Label>
              <EditableText
                ariaLabel="Etiqueta de la relación"
                value={selectedEdge.data?.label ?? ""}
                onCommit={(label) => updateEdgeData(selectedEdge.id, { label })}
                placeholder="Ej. consulta, hereda..."
              />
            </section>

            <section className="flex items-center gap-2">
              <input
                id="edge-animated"
                type="checkbox"
                checked={Boolean(selectedEdge.data?.animated)}
                onChange={(event) => updateEdgeData(selectedEdge.id, { animated: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
              />
              <Label htmlFor="edge-animated" className="cursor-pointer">
                Animar conexión
              </Label>
            </section>

            <Separator />
            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar conexión
            </Button>
          </>
        ) : (
          <div className="rounded-lg border border-dashed p-5 text-center">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Selecciona un nodo o una conexión del lienzo para editar sus propiedades.
            </p>
          </div>
        )}

        <ValidationSummary errors={errors} />
      </div>
    </div>
  )
}

export function PropertiesPanel(props: PropertiesPanelProps) {
  const engine = useDiagramStore((state) => state.engine)
  if (engine === "CLOUD_INFRASTRUCTURE") return <CloudPropertiesPanel {...props} />
  if (engine === "UML_CLASS") return <UmlPropertiesPanel {...props} />
  if (engine === "DATABASE_ERD") return <ErdPropertiesPanel {...props} />
  return <LegacyPropertiesPanel {...props} />
}
