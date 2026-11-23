import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react"

import {
  CheckboxField,
  EditableText,
  Field,
  PanelHeader,
  SectionTitle,
  SelectField,
  Tabs,
} from "@/components/diagram/PanelControls"
import { ValidationSummary } from "@/components/diagram/ValidationSummary"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  ERD_RELATION_DEFINITIONS,
  getErdRelationDefinition,
} from "@/features/diagram/database/catalog"
import { ERD_ENGINES, getErdTypeOptions } from "@/features/diagram/database/dataTypes"
import { generateErdDdl } from "@/features/diagram/database/ddl"
import {
  createErdColumn,
  createErdConstraint,
  createErdIndex,
  createErdNodeModel,
  createErdRelationModel,
} from "@/features/diagram/database/model"
import type {
  ErdCardinality,
  ErdConstraintType,
  ErdEngine,
  ErdIndexType,
  ErdNodeKind,
  ErdNodeModel,
  ErdRelationKind,
  ErdRelationModel,
} from "@/features/diagram/database/types"
import type { DiagramEdge, DiagramNode } from "@/features/diagram/types"
import { validateDiagram } from "@/features/diagram/validation"
import { useDiagramStore } from "@/store/diagramStore"

type ErdTab = "general" | "columns" | "relationships" | "style"

const CARDINALITY_OPTIONS: Array<{ value: ErdCardinality; label: string }> = [
  { value: "ONE_TO_ONE", label: "1 — 1" },
  { value: "ONE_TO_MANY", label: "1 — *" },
  { value: "MANY_TO_ONE", label: "* — 1" },
  { value: "MANY_TO_MANY", label: "* — *" },
]

const INDEX_TYPE_OPTIONS: Array<{ value: ErdIndexType; label: string }> = [
  { value: "BTREE", label: "BTREE" },
  { value: "HASH", label: "HASH" },
  { value: "GIN", label: "GIN" },
  { value: "FULLTEXT", label: "FULLTEXT" },
]

const CONSTRAINT_TYPE_OPTIONS: Array<{ value: ErdConstraintType; label: string }> = [
  { value: "PRIMARY_KEY", label: "Primary Key" },
  { value: "FOREIGN_KEY", label: "Foreign Key" },
  { value: "UNIQUE", label: "Unique" },
  { value: "CHECK", label: "Check" },
  { value: "NOT_NULL", label: "Not Null" },
]

function swap<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (target < 0 || target >= items.length) return items
  const copy = [...items]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  return copy
}

export interface ErdPropertiesPanelProps {
  onClose?: () => void
}

export function ErdPropertiesPanel({ onClose }: ErdPropertiesPanelProps) {
  const engine = useDiagramStore((state) => state.engine)
  const erdEngine = useDiagramStore((state) => state.erdEngine)
  const nodes = useDiagramStore((state) => state.history.present.nodes)
  const edges = useDiagramStore((state) => state.history.present.edges)
  const viewport = useDiagramStore((state) => state.history.present.viewport)
  const updateNodeData = useDiagramStore((state) => state.updateNodeData)
  const updateEdgeData = useDiagramStore((state) => state.updateEdgeData)
  const setErdEngine = useDiagramStore((state) => state.setErdEngine)
  const applyErdLayout = useDiagramStore((state) => state.applyErdLayout)
  const focusNode = useDiagramStore((state) => state.focusNode)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)
  const [tab, setTab] = useState<ErdTab>("general")
  const [search, setSearch] = useState("")
  const [showDdl, setShowDdl] = useState(false)

  const snapshot = useMemo(() => ({ nodes, edges, viewport }), [nodes, edges, viewport])
  const errors = useMemo(() => validateDiagram(snapshot, engine), [snapshot, engine])
  const selectedNode = nodes.find((node) => node.selected)
  const selectedEdge = edges.find((edge) => edge.selected)
  const tableMatches = nodes.filter(
    (node) =>
      node.type === "erdTable" &&
      node.data.label.toLowerCase().includes(search.trim().toLowerCase()),
  )

  function getModel(node: DiagramNode): ErdNodeModel {
    return node.data.erd ?? createErdNodeModel(String(node.type) as ErdNodeKind, erdEngine, { name: node.data.label })
  }

  function patchModel(node: DiagramNode, patch: Partial<ErdNodeModel>) {
    updateNodeData(node.id, { erd: { ...getModel(node), ...patch } })
  }

  function patchRelation(edge: DiagramEdge, patch: Partial<ErdRelationModel>) {
    const model = edge.data?.erd ?? createErdRelationModel()
    updateEdgeData(edge.id, { erd: { ...model, ...patch } })
  }

  function renderGeneral() {
    if (!selectedNode && !selectedEdge) return null
    if (selectedEdge) {
      const kind = String(selectedEdge.data?.relation ?? "oneToMany") as ErdRelationKind
      return (
        <div className="space-y-4">
          <SelectField
            label="Tipo de relación"
            value={kind}
            options={ERD_RELATION_DEFINITIONS.map((definition) => ({
              value: definition.kind,
              label: definition.label,
            }))}
            onChange={(relation) => updateEdgeData(selectedEdge.id, { relation })}
          />
          <p className="text-[11px] leading-snug text-muted-foreground">
            {getErdRelationDefinition(kind).description}
          </p>
          <Field label="Nombre">
            <EditableText
              ariaLabel="Nombre de la relación ERD"
              value={selectedEdge.data?.label ?? ""}
              onCommit={(label) => updateEdgeData(selectedEdge.id, { label })}
            />
          </Field>
          <Separator />
          <Button variant="destructive" size="sm" onClick={deleteSelection}>
            <Trash2 /> Eliminar relación
          </Button>
        </div>
      )
    }

    const node = selectedNode!
    const model = getModel(node)
    return (
      <div className="space-y-4">
        <Field label="Nombre">
          <EditableText
            ariaLabel="Nombre del elemento ERD"
            value={node.data.label}
            onCommit={(label) => {
              updateNodeData(node.id, { label })
              patchModel(node, { name: label })
            }}
          />
        </Field>
        <Field label="Schema">
          <EditableText
            ariaLabel="Schema ERD"
            value={model.schema}
            onCommit={(schema) => patchModel(node, { schema })}
          />
        </Field>
        <Field label="Tipo de elemento">
          <Badge variant="outline">{model.kind.replace("erd", "")}</Badge>
        </Field>
        <Field label="Descripción">
          <EditableText
            ariaLabel="Descripción ERD"
            multiline
            value={model.description}
            onCommit={(description) => {
              patchModel(node, { description })
              updateNodeData(node.id, { description })
            }}
          />
        </Field>
        {(model.kind === "erdFunction" ||
          model.kind === "erdStoredProcedure" ||
          model.kind === "erdTrigger") && (
          <Field label="Definición SQL">
            <EditableText
              ariaLabel="Definición SQL"
              multiline
              value={model.definition ?? ""}
              onCommit={(definition) => patchModel(node, { definition })}
              className="font-mono text-xs"
            />
          </Field>
        )}
        <Separator />
        <Button variant="destructive" size="sm" onClick={deleteSelection}>
          <Trash2 /> Eliminar elemento
        </Button>
      </div>
    )
  }

  function renderColumns() {
    if (!selectedNode) {
      return (
        <p className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
          Selecciona una tabla o vista para editar sus columnas.
        </p>
      )
    }
    const node = selectedNode
    const model = getModel(node)
    const supportsColumns =
      model.kind === "erdTable" || model.kind === "erdView" || model.kind === "erdMaterializedView"
    if (!supportsColumns) {
      return (
        <p className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
          Este elemento no contiene columnas.
        </p>
      )
    }
    const typeOptions = getErdTypeOptions(erdEngine)
    const optionsWithCurrent = (current: string) =>
      typeOptions.includes(current) ? typeOptions : [current, ...typeOptions]

    function patchColumn(id: string, patch: Partial<(typeof model.columns)[number]>) {
      patchModel(node, {
        columns: model.columns.map((column) => (column.id === id ? { ...column, ...patch } : column)),
      })
    }

    function numericPatch(columnId: string, key: "length" | "precision" | "scale", raw: string) {
      patchColumn(columnId, { [key]: raw === "" ? undefined : Number(raw) })
    }

    return (
      <div className="space-y-4">
        <SectionTitle>Columnas</SectionTitle>
        {model.columns.map((column, index) => (
          <div key={column.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                Columna {index + 1}
              </span>
              <div className="flex gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Subir columna"
                  onClick={() => patchModel(node, { columns: swap(model.columns, index, -1) })}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Bajar columna"
                  onClick={() => patchModel(node, { columns: swap(model.columns, index, 1) })}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-destructive"
                  aria-label="Eliminar columna"
                  onClick={() =>
                    patchModel(node, {
                      columns: model.columns.filter((item) => item.id !== column.id),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <Field label="Nombre">
              <EditableText
                ariaLabel="Nombre de columna"
                value={column.name}
                onCommit={(name) => patchColumn(column.id, { name })}
              />
            </Field>
            <SelectField
              label="Tipo de dato"
              value={column.dataType}
              options={optionsWithCurrent(column.dataType).map((type) => ({ value: type, label: type }))}
              onChange={(dataType) => patchColumn(column.id, { dataType })}
            />
            <div className="grid grid-cols-3 gap-2">
              <Field label="Longitud">
                <Input
                  aria-label="Longitud"
                  type="number"
                  value={column.length ?? ""}
                  onChange={(event) => numericPatch(column.id, "length", event.target.value)}
                />
              </Field>
              <Field label="Precisión">
                <Input
                  aria-label="Precisión"
                  type="number"
                  value={column.precision ?? ""}
                  onChange={(event) => numericPatch(column.id, "precision", event.target.value)}
                />
              </Field>
              <Field label="Escala">
                <Input
                  aria-label="Escala"
                  type="number"
                  value={column.scale ?? ""}
                  onChange={(event) => numericPatch(column.id, "scale", event.target.value)}
                />
              </Field>
            </div>
            <Field label="Valor por defecto">
              <EditableText
                ariaLabel="Valor por defecto de columna"
                value={column.defaultValue ?? ""}
                onCommit={(defaultValue) => patchColumn(column.id, { defaultValue })}
              />
            </Field>
            <Field label="Descripción">
              <EditableText
                ariaLabel="Descripción de columna"
                value={column.description ?? ""}
                onCommit={(description) => patchColumn(column.id, { description })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <CheckboxField
                label="Primary Key"
                checked={column.primaryKey}
                onChange={(primaryKey) =>
                  patchColumn(column.id, { primaryKey, nullable: primaryKey ? false : column.nullable })
                }
              />
              <CheckboxField
                label="Foreign Key"
                checked={column.foreignKey}
                onChange={(foreignKey) => patchColumn(column.id, { foreignKey })}
              />
              <CheckboxField
                label="Nullable"
                checked={column.nullable}
                onChange={(nullable) => patchColumn(column.id, { nullable, primaryKey: nullable ? false : column.primaryKey })}
              />
              <CheckboxField
                label="Unique"
                checked={column.unique}
                onChange={(unique) => patchColumn(column.id, { unique })}
              />
              <CheckboxField
                label="Auto Increment"
                checked={column.autoIncrement}
                onChange={(autoIncrement) => patchColumn(column.id, { autoIncrement })}
              />
            </div>
          </div>
        ))}
        <Button
          size="sm"
          onClick={() =>
            patchModel(node, {
              columns: [
                ...model.columns,
                createErdColumn({ dataType: getErdTypeOptions(erdEngine)[0] ?? "VARCHAR" }),
              ],
            })
          }
        >
          <Plus /> Agregar columna
        </Button>

        <Separator />
        <SectionTitle>Índices</SectionTitle>
        {model.indexes.map((index) => (
          <div key={index.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
            <Field label="Nombre">
              <EditableText
                ariaLabel="Nombre del índice"
                value={index.name}
                onCommit={(name) =>
                  patchModel(node, {
                    indexes: model.indexes.map((item) => (item.id === index.id ? { ...item, name } : item)),
                  })
                }
              />
            </Field>
            <SelectField
              label="Tipo"
              value={index.type}
              options={INDEX_TYPE_OPTIONS}
              onChange={(type) =>
                patchModel(node, {
                  indexes: model.indexes.map((item) => (item.id === index.id ? { ...item, type } : item)),
                })
              }
            />
            <CheckboxField
              label="Único"
              checked={index.unique}
              onChange={(unique) =>
                patchModel(node, {
                  indexes: model.indexes.map((item) => (item.id === index.id ? { ...item, unique } : item)),
                })
              }
            />
            <div className="space-y-1">
              <p className="text-[10px] font-semibold text-muted-foreground">Columnas</p>
              {model.columns.map((column) => (
                <CheckboxField
                  key={column.id}
                  label={column.name}
                  checked={index.columns.includes(column.id)}
                  onChange={(checked) =>
                    patchModel(node, {
                      indexes: model.indexes.map((item) =>
                        item.id === index.id
                          ? {
                              ...item,
                              columns: checked
                                ? [...item.columns, column.id]
                                : item.columns.filter((id) => id !== column.id),
                            }
                          : item,
                      ),
                    })
                  }
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                patchModel(node, { indexes: model.indexes.filter((item) => item.id !== index.id) })
              }
            >
              <Trash2 /> Eliminar índice
            </Button>
          </div>
        ))}
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            patchModel(node, {
              indexes: [
                ...model.indexes,
                createErdIndex({ name: `idx_${model.name}_${model.indexes.length + 1}` }),
              ],
            })
          }
        >
          <Plus /> Crear índice
        </Button>

        <Separator />
        <SectionTitle>Restricciones</SectionTitle>
        {model.constraints.map((constraint) => (
          <div key={constraint.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
            <Field label="Nombre">
              <EditableText
                ariaLabel="Nombre de la restricción"
                value={constraint.name}
                onCommit={(name) =>
                  patchModel(node, {
                    constraints: model.constraints.map((item) =>
                      item.id === constraint.id ? { ...item, name } : item,
                    ),
                  })
                }
              />
            </Field>
            <SelectField
              label="Tipo"
              value={constraint.type}
              options={CONSTRAINT_TYPE_OPTIONS}
              onChange={(type) =>
                patchModel(node, {
                  constraints: model.constraints.map((item) =>
                    item.id === constraint.id ? { ...item, type } : item,
                  ),
                })
              }
            />
            {constraint.type === "CHECK" && (
              <Field label="Expresión">
                <EditableText
                  ariaLabel="Expresión CHECK"
                  value={constraint.expression ?? ""}
                  onCommit={(expression) =>
                    patchModel(node, {
                      constraints: model.constraints.map((item) =>
                        item.id === constraint.id ? { ...item, expression } : item,
                      ),
                    })
                  }
                  className="font-mono text-xs"
                />
              </Field>
            )}
            <div className="space-y-1">
              <p className="text-[10px] font-semibold text-muted-foreground">Columnas</p>
              {model.columns.map((column) => (
                <CheckboxField
                  key={column.id}
                  label={column.name}
                  checked={constraint.columns.includes(column.id)}
                  onChange={(checked) =>
                    patchModel(node, {
                      constraints: model.constraints.map((item) =>
                        item.id === constraint.id
                          ? {
                              ...item,
                              columns: checked
                                ? [...item.columns, column.id]
                                : item.columns.filter((id) => id !== column.id),
                            }
                          : item,
                      ),
                    })
                  }
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                patchModel(node, {
                  constraints: model.constraints.filter((item) => item.id !== constraint.id),
                })
              }
            >
              <Trash2 /> Eliminar restricción
            </Button>
          </div>
        ))}
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            patchModel(node, {
              constraints: [
                ...model.constraints,
                createErdConstraint({ name: `constraint_${model.constraints.length + 1}` }),
              ],
            })
          }
        >
          <Plus /> Crear restricción
        </Button>
      </div>
    )
  }

  function renderRelationEditor(edge: DiagramEdge) {
    const model = edge.data?.erd ?? createErdRelationModel()
    const sourceNode = nodes.find((node) => node.id === edge.source)
    const targetNode = nodes.find((node) => node.id === edge.target)
    const sourceModel = sourceNode ? getModel(sourceNode) : undefined
    const targetModel = targetNode ? getModel(targetNode) : undefined
    const kind = String(edge.data?.relation ?? "oneToMany") as ErdRelationKind

    return (
      <div className="space-y-3">
        <SelectField
          label="Cardinalidad de relación"
          value={kind}
          options={ERD_RELATION_DEFINITIONS.map((definition) => ({
            value: definition.kind,
            label: definition.label,
          }))}
          onChange={(relation) => updateEdgeData(edge.id, { relation })}
        />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Tabla origen">
            <p className="truncate rounded-md border bg-muted/40 px-3 py-2 text-xs">
              {sourceModel?.name ?? "?"}
            </p>
          </Field>
          <Field label="Tabla destino">
            <p className="truncate rounded-md border bg-muted/40 px-3 py-2 text-xs">
              {targetModel?.name ?? "?"}
            </p>
          </Field>
        </div>
        <SelectField
          label="Columna origen"
          value={model.sourceColumnId}
          options={[
            { value: "", label: "Sin seleccionar" },
            ...(sourceModel?.columns ?? []).map((column) => ({ value: column.id, label: column.name })),
          ]}
          onChange={(sourceColumnId) => patchRelation(edge, { sourceColumnId })}
        />
        <SelectField
          label="Columna destino (FK)"
          value={model.targetColumnId}
          options={[
            { value: "", label: "Sin seleccionar" },
            ...(targetModel?.columns ?? []).map((column) => ({ value: column.id, label: column.name })),
          ]}
          onChange={(targetColumnId) => {
            patchRelation(edge, { targetColumnId })
            if (targetNode && targetColumnId) {
              patchModel(targetNode, {
                columns: getModel(targetNode).columns.map((column) =>
                  column.id === targetColumnId ? { ...column, foreignKey: true } : column,
                ),
              })
            }
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            label="Cardinalidad origen"
            value={model.source.cardinality}
            options={CARDINALITY_OPTIONS}
            onChange={(cardinality) =>
              patchRelation(edge, { source: { ...model.source, cardinality } })
            }
          />
          <SelectField
            label="Cardinalidad destino"
            value={model.target.cardinality}
            options={CARDINALITY_OPTIONS}
            onChange={(cardinality) =>
              patchRelation(edge, { target: { ...model.target, cardinality } })
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <CheckboxField
            label="Origen opcional"
            checked={model.source.optional}
            onChange={(optional) => patchRelation(edge, { source: { ...model.source, optional } })}
          />
          <CheckboxField
            label="Destino opcional"
            checked={model.target.optional}
            onChange={(optional) => patchRelation(edge, { target: { ...model.target, optional } })}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <CheckboxField
            label="Foreign Key"
            checked={model.foreignKey}
            onChange={(foreignKey) => patchRelation(edge, { foreignKey })}
          />
          <CheckboxField
            label="Identifying"
            checked={model.identifying}
            onChange={(identifying) => patchRelation(edge, { identifying })}
          />
        </div>
      </div>
    )
  }

  function renderRelationships() {
    if (selectedEdge) return renderRelationEditor(selectedEdge)
    if (!selectedNode) {
      return (
        <p className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
          Selecciona una relación para configurar cardinalidad y columnas FK.
        </p>
      )
    }
    const incident = edges.filter(
      (edge) => edge.source === selectedNode.id || edge.target === selectedNode.id,
    )
    return (
      <div className="space-y-3">
        <SectionTitle>Relaciones del elemento</SectionTitle>
        {incident.length === 0 ? (
          <p className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
            Este elemento todavía no tiene relaciones.
          </p>
        ) : (
          incident.map((edge) => (
            <div key={edge.id} className="rounded-lg border bg-slate-50 p-2.5">
              {renderRelationEditor(edge)}
            </div>
          ))
        )}
      </div>
    )
  }

  function renderStyle() {
    if (selectedEdge) {
      const model = selectedEdge.data?.erd ?? createErdRelationModel()
      return (
        <Field label="Color de relación">
          <input
            aria-label="Color de relación ERD"
            type="color"
            value={model.color ?? "#6366f1"}
            onChange={(event) => patchRelation(selectedEdge, { color: event.target.value })}
            className="h-10 w-full cursor-pointer rounded-md border bg-white p-1"
          />
        </Field>
      )
    }
    if (!selectedNode) return null
    const model = getModel(selectedNode)
    return (
      <div className="space-y-3">
        <CheckboxField
          label="Colapsado"
          checked={model.collapsed}
          onChange={(collapsed) => patchModel(selectedNode, { collapsed })}
        />
        <Field label="Color del nodo">
          <input
            aria-label="Color del nodo ERD"
            type="color"
            value={model.color ?? "#cbd5e1"}
            onChange={(event) => patchModel(selectedNode, { color: event.target.value })}
            className="h-10 w-full cursor-pointer rounded-md border bg-white p-1"
          />
        </Field>
      </div>
    )
  }

  function renderTools() {
    return (
      <div className="space-y-3 rounded-lg border bg-slate-50 p-3">
        <SelectField
          label="Motor de base de datos"
          value={erdEngine}
          options={ERD_ENGINES.map((item) => ({ value: item.id, label: item.label }))}
          onChange={(value: ErdEngine) => setErdEngine(value)}
        />
        <Field label="Buscar tabla">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              aria-label="Buscar tabla"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre de tabla"
              className="pl-8"
            />
          </div>
        </Field>
        {search.trim() && (
          <div className="space-y-1">
            {tableMatches.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">Sin coincidencias.</p>
            ) : (
              tableMatches.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => focusNode(node.id)}
                  className="flex w-full items-center justify-between rounded border bg-white px-2 py-1 text-left text-[11px] hover:bg-muted"
                >
                  <span>{node.data.label}</span>
                  <span className="text-muted-foreground">{node.data.erd?.schema ?? "public"}</span>
                </button>
              ))
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={applyErdLayout}>
            Alinear / agrupar
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowDdl((value) => !value)}>
            {showDdl ? "Ocultar DDL" : "Ver DDL"}
          </Button>
        </div>
        {showDdl && (
          <pre className="max-h-56 overflow-auto rounded-md bg-slate-900 p-2 text-[10px] leading-relaxed text-slate-100">
            {generateErdDdl(snapshot, erdEngine)}
          </pre>
        )}
      </div>
    )
  }

  const hasSelection = Boolean(selectedNode || selectedEdge)
  const tabs: Array<{ id: ErdTab; label: string }> = selectedEdge
    ? [
        { id: "general", label: "General" },
        { id: "relationships", label: "Relationships" },
        { id: "style", label: "Style" },
      ]
    : [
        { id: "general", label: "General" },
        { id: "columns", label: "Columns" },
        { id: "relationships", label: "Relationships" },
        { id: "style", label: "Style" },
      ]

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader title="Propiedades ERD" subtitle="Modelado relacional" onClose={onClose} />
      {hasSelection ? <Tabs tabs={tabs} active={tab} onChange={setTab} /> : null}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {renderTools()}
        {!hasSelection ? (
          <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
            Selecciona una tabla o relación para editarla.
          </div>
        ) : (
          <>
            {tab === "general" && renderGeneral()}
            {tab === "columns" && renderColumns()}
            {tab === "relationships" && renderRelationships()}
            {tab === "style" && renderStyle()}
          </>
        )}
        <ValidationSummary errors={errors} />
      </div>
    </div>
  )
}
