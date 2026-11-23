import { useEffect, useMemo, useState } from "react"
import { Layers3, Trash2, X } from "lucide-react"

import { CloudIcon } from "@/components/diagram/CloudIcon"
import { ValidationSummary } from "@/components/diagram/ValidationSummary"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { getRelationDefinition, getRelationsForEngine } from "@/features/diagram/catalog"
import {
  getCloudCategoryLabel,
  getCloudProviderDefinition,
  tryGetCloudServiceDefinition,
} from "@/features/diagram/cloud/catalog"
import { getCloudDescendantIds } from "@/features/diagram/cloud/groups"
import { getPropertySchema } from "@/features/diagram/cloud/propertySchemas"
import type {
  CloudPropertyField,
  CloudPropertyValue,
} from "@/features/diagram/cloud/types"
import { validateDiagram } from "@/features/diagram/validation"
import type { DiagramNode } from "@/features/diagram/types"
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

  const shared = {
    value: draft,
    placeholder,
    "aria-label": ariaLabel,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.target.value),
    onBlur: () => {
      if (draft !== value) onCommit(draft)
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && !multiline) (event.currentTarget as HTMLElement).blur()
    },
    className,
  }

  return multiline ? <Textarea {...shared} /> : <Input {...shared} />
}

function toDraft(value: CloudPropertyValue | undefined): string {
  if (value === undefined) return ""
  if (Array.isArray(value)) return value.join(", ")
  return String(value)
}

interface PropertyFieldProps {
  field: CloudPropertyField
  value: CloudPropertyValue | undefined
  onCommit: (value: CloudPropertyValue) => void
}

function PropertyField({ field, value, onCommit }: PropertyFieldProps) {
  const [draft, setDraft] = useState(() => toDraft(value))
  useEffect(() => setDraft(toDraft(value)), [value])

  if (field.type === "boolean") {
    return (
      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onCommit(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
        />
        {field.label}
      </label>
    )
  }

  if (field.type === "select") {
    return (
      <div className="space-y-1">
        <Label htmlFor={`prop-${field.key}`}>{field.label}</Label>
        <select
          id={`prop-${field.key}`}
          value={String(value ?? "")}
          onChange={(event) => onCommit(event.target.value)}
          className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs shadow-sm"
        >
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return (
    <div className="space-y-1">
      <Label htmlFor={`prop-${field.key}`}>
        {field.label}
        {field.required && <span className="ml-1 text-destructive">*</span>}
      </Label>
      {field.type === "textarea" ? (
        <Textarea
          id={`prop-${field.key}`}
          value={draft}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => onCommit(draft)}
          className="text-xs"
        />
      ) : (
        <Input
          id={`prop-${field.key}`}
          type={field.type === "number" ? "number" : "text"}
          min={field.min}
          max={field.max}
          placeholder={field.placeholder}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (field.type === "number") {
              const numeric = Number(draft)
              if (!Number.isFinite(numeric)) return
              let next = numeric
              if (field.min !== undefined) next = Math.max(field.min, next)
              if (field.max !== undefined) next = Math.min(field.max, next)
              onCommit(next)
              return
            }
            if (field.type === "tags") {
              onCommit(
                draft
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean),
              )
              return
            }
            onCommit(draft)
          }}
          className="h-9 text-xs"
        />
      )}
      {field.help && <p className="text-[10px] text-muted-foreground">{field.help}</p>}
    </div>
  )
}

function getNodeSize(node: DiagramNode) {
  return node.data.size ?? { width: 230, height: 104 }
}

interface CloudPropertiesPanelProps {
  onClose?: () => void
}

export function CloudPropertiesPanel({ onClose }: CloudPropertiesPanelProps) {
  const nodes = useDiagramStore((state) => state.history.present.nodes)
  const edges = useDiagramStore((state) => state.history.present.edges)
  const viewport = useDiagramStore((state) => state.history.present.viewport)
  const snapshot = useMemo(() => ({ nodes, edges, viewport }), [nodes, edges, viewport])
  const errors = useMemo(() => validateDiagram(snapshot, "CLOUD_INFRASTRUCTURE"), [snapshot])

  const updateNodeData = useDiagramStore((state) => state.updateNodeData)
  const updateCloudProperties = useDiagramStore((state) => state.updateCloudProperties)
  const updateNodeSize = useDiagramStore((state) => state.updateNodeSize)
  const setGroupCollapsed = useDiagramStore((state) => state.setGroupCollapsed)
  const updateEdgeData = useDiagramStore((state) => state.updateEdgeData)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)

  const selectedNodes = nodes.filter((node) => node.selected)
  const selectedEdges = edges.filter((edge) => edge.selected)
  const selectedNode = selectedNodes[0]
  const selectedEdge = selectedEdges[0]
  const multiple = selectedNodes.length + selectedEdges.length > 1

  const definition = selectedNode ? tryGetCloudServiceDefinition(selectedNode.data.serviceId) : undefined
  const schema = definition ? getPropertySchema(definition.propertySchemaId) : undefined
  const relationOptions = useMemo(() => getRelationsForEngine("CLOUD_INFRASTRUCTURE"), [])

  const parentOptions = useMemo(() => {
    if (!selectedNode) return []
    const excluded = new Set([selectedNode.id, ...getCloudDescendantIds(nodes, selectedNode.id)])
    return nodes.filter((node) => !excluded.has(node.id))
  }, [nodes, selectedNode])

  const groupOptions = useMemo(() => {
    if (!selectedNode) return []
    return nodes.filter(
      (node) =>
        node.id !== selectedNode.id &&
        (node.data.nodeType === "cloudGroup" ||
          Boolean(tryGetCloudServiceDefinition(node.data.serviceId)?.capabilities.includes("managedGroup"))),
    )
  }, [nodes, selectedNode])

  function commitName(value: string) {
    if (!selectedNode) return
    const trimmed = value.trim() || definition?.name || "Cloud Resource"
    const properties = { ...selectedNode.data.properties }
    if (schema?.fields.some((field) => field.key === "name")) properties.name = trimmed
    updateNodeData(selectedNode.id, { label: trimmed, customName: trimmed, properties })
  }

  function toggleGroupMembership(groupId: string) {
    if (!selectedNode) return
    const current = selectedNode.data.groupIds ?? []
    const groupIds = current.includes(groupId)
      ? current.filter((id) => id !== groupId)
      : [...current, groupId]
    updateNodeData(selectedNode.id, { groupIds })
  }

  function commitSize(axis: "width" | "height", raw: string) {
    if (!selectedNode) return
    const numeric = Number(raw)
    if (!Number.isFinite(numeric)) return
    updateNodeSize(selectedNode.id, {
      ...getNodeSize(selectedNode),
      [axis]: Math.max(80, Math.round(numeric)),
    })
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold">Propiedades cloud</h2>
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
              Puedes mover varios elementos arrastrando cualquiera de los seleccionados.
            </p>
            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar selección
            </Button>
          </section>
        ) : selectedNode ? (
          <>
            <section className="rounded-lg border bg-slate-50/70 p-3">
              <div className="flex items-center gap-2">
                <CloudIcon path={selectedNode.data.iconPath} name={definition?.name ?? selectedNode.data.label} className="h-8 w-8" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">
                    {definition?.name ?? "Recurso cloud"}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {selectedNode.data.provider
                      ? getCloudProviderDefinition(selectedNode.data.provider).label
                      : "Proveedor no definido"}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <Badge variant="outline" className="text-[9px]">
                  {selectedNode.data.nodeType ?? "cloudResource"}
                </Badge>
                {definition && (
                  <Badge variant="secondary" className="text-[9px]">
                    {getCloudCategoryLabel(definition.category)}
                  </Badge>
                )}
                {selectedNode.data.status && selectedNode.data.status !== "unknown" && (
                  <Badge className="text-[9px]">{selectedNode.data.status}</Badge>
                )}
              </div>
            </section>

            <section className="space-y-2">
              <Label htmlFor="cloud-name">Nombre</Label>
              <EditableText
                ariaLabel="Nombre del recurso cloud"
                value={selectedNode.data.customName ?? selectedNode.data.label}
                onCommit={commitName}
              />
            </section>

            {definition?.description && (
              <p className="text-[11px] leading-snug text-muted-foreground">{definition.description}</p>
            )}

            {schema && schema.fields.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-xs font-semibold">Propiedades del servicio</p>
                  {schema.fields
                    .filter((field) => field.key !== "name")
                    .map((field) => (
                      <PropertyField
                        key={field.key}
                        field={field}
                        value={selectedNode.data.properties?.[field.key]}
                        onCommit={(value) => updateCloudProperties(selectedNode.id, { [field.key]: value })}
                      />
                    ))}
                </div>
              </>
            )}

            <Separator />
            <div className="space-y-3">
              <p className="text-xs font-semibold">Estructura</p>
              <div className="space-y-1">
                <Label htmlFor="cloud-parent">Padre espacial</Label>
                <select
                  id="cloud-parent"
                  value={selectedNode.data.parentId ?? ""}
                  onChange={(event) =>
                    updateNodeData(selectedNode.id, { parentId: event.target.value || null })
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs shadow-sm"
                >
                  <option value="">Sin padre</option>
                  {parentOptions.map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.data.customName || node.data.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-muted-foreground">
                  La jerarquía usa posiciones relativas; ajusta el nodo en el lienzo si cambias de padre.
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  <Layers3 className="h-3.5 w-3.5 text-violet-500" /> Pertenencia administrativa
                </p>
                {groupOptions.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground">
                    Agrega un Logical Group o un grupo administrado para agrupar recursos.
                  </p>
                ) : (
                  <div className="space-y-1 rounded-lg border p-2">
                    {groupOptions.map((node) => {
                      const checked = selectedNode.data.groupIds?.includes(node.id) ?? false
                      return (
                        <label key={node.id} className="flex items-center gap-2 text-[11px]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleGroupMembership(node.id)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-primary"
                          />
                          <span className="truncate">{node.data.customName || node.data.label}</span>
                        </label>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="cloud-width">Ancho</Label>
                  <Input
                    id="cloud-width"
                    type="number"
                    min={80}
                    defaultValue={getNodeSize(selectedNode).width}
                    key={`${selectedNode.id}-width`}
                    onBlur={(event) => commitSize("width", event.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cloud-height">Alto</Label>
                  <Input
                    id="cloud-height"
                    type="number"
                    min={80}
                    defaultValue={getNodeSize(selectedNode).height}
                    key={`${selectedNode.id}-height`}
                    onBlur={(event) => commitSize("height", event.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {(selectedNode.data.nodeType === "cloudGroup" ||
                definition?.capabilities.includes("managedGroup")) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setGroupCollapsed(selectedNode.id, !selectedNode.data.collapsed)
                  }
                >
                  {selectedNode.data.collapsed ? "Expandir grupo" : "Contraer grupo"}
                </Button>
              )}
            </div>

            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar nodo
            </Button>
          </>
        ) : selectedEdge ? (
          <>
            <section className="space-y-2">
              <Label htmlFor="cloud-relation">Tipo de relación</Label>
              <select
                id="cloud-relation"
                value={selectedEdge.data?.relation ?? "https"}
                onChange={(event) =>
                  updateEdgeData(selectedEdge.id, {
                    relation: event.target.value as (typeof relationOptions)[number]["kind"],
                  })
                }
                className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs shadow-sm"
              >
                {relationOptions.map((relation) => (
                  <option key={relation.kind} value={relation.kind}>
                    {relation.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {getRelationDefinition(selectedEdge.data?.relation ?? "https").description}
              </p>
            </section>

            <section className="space-y-2">
              <Label htmlFor="cloud-edge-label">Etiqueta</Label>
              <EditableText
                ariaLabel="Etiqueta de la relación cloud"
                value={selectedEdge.data?.label ?? ""}
                onCommit={(label) => updateEdgeData(selectedEdge.id, { label })}
                placeholder="Ej. HTTPS público"
              />
            </section>

            <section className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="cloud-protocol">Protocolo</Label>
                <EditableText
                  ariaLabel="Protocolo de la relación"
                  value={String(selectedEdge.data?.protocol ?? "")}
                  onCommit={(protocol) => updateEdgeData(selectedEdge.id, { protocol })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cloud-port">Puerto</Label>
                <EditableText
                  ariaLabel="Puerto de la relación"
                  value={String(selectedEdge.data?.port ?? "")}
                  onCommit={(port) => updateEdgeData(selectedEdge.id, { port })}
                  placeholder="443"
                />
              </div>
            </section>

            <section className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="cloud-direction">Dirección</Label>
                <select
                  id="cloud-direction"
                  value={selectedEdge.data?.direction ?? "unidirectional"}
                  onChange={(event) =>
                    updateEdgeData(selectedEdge.id, {
                      direction: event.target.value as "unidirectional" | "bidirectional",
                    })
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs shadow-sm"
                >
                  <option value="unidirectional">Unidireccional</option>
                  <option value="bidirectional">Bidireccional</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="cloud-line-style">Trazo</Label>
                <select
                  id="cloud-line-style"
                  value={selectedEdge.data?.lineStyle ?? "solid"}
                  onChange={(event) =>
                    updateEdgeData(selectedEdge.id, {
                      lineStyle: event.target.value as "solid" | "dashed" | "dotted",
                    })
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-white px-2 text-xs shadow-sm"
                >
                  <option value="solid">Sólido</option>
                  <option value="dashed">Discontinuo</option>
                  <option value="dotted">Punteado</option>
                </select>
              </div>
            </section>

            <section className="flex items-center gap-3">
              <div className="space-y-1">
                <Label htmlFor="cloud-color">Color</Label>
                <input
                  id="cloud-color"
                  type="color"
                  value={selectedEdge.data?.color ?? "#6366f1"}
                  onChange={(event) => updateEdgeData(selectedEdge.id, { color: event.target.value })}
                  className="h-9 w-12 cursor-pointer rounded border bg-white p-1"
                />
              </div>
              <label className="mt-5 flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(selectedEdge.data?.animated)}
                  onChange={(event) =>
                    updateEdgeData(selectedEdge.id, { animated: event.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                Animar conexión
              </label>
            </section>

            <Button variant="destructive" size="sm" onClick={deleteSelection}>
              <Trash2 /> Eliminar conexión
            </Button>
          </>
        ) : (
          <div className="rounded-lg border border-dashed p-5 text-center">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Selecciona un recurso de infraestructura o una conexión para editar sus propiedades.
            </p>
          </div>
        )}

        <ValidationSummary errors={errors} />
      </div>
    </div>
  )
}
