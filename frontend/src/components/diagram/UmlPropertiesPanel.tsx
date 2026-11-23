import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"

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
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  createUmlAttribute,
  createUmlConstant,
  createUmlMethod,
  createUmlParameter,
  getUmlModel,
} from "@/features/diagram/uml/format"
import {
  createUmlRelationModel,
  getUmlRelationDefinition,
  isUmlRelationKind,
  UML_RELATION_DEFINITIONS,
} from "@/features/diagram/uml/relations"
import type {
  UmlAggregateEnd,
  UmlAttribute,
  UmlClassModel,
  UmlDirection,
  UmlMethod,
  UmlParameter,
  UmlRelationKind,
  UmlVisibility,
} from "@/features/diagram/uml/types"
import type { DiagramEdge, DiagramNode } from "@/features/diagram/types"
import { validateDiagram } from "@/features/diagram/validation"
import { useDiagramStore } from "@/store/diagramStore"

type UmlTab = "general" | "attributes" | "methods" | "relationships" | "style"

const VISIBILITY_OPTIONS: Array<{ value: UmlVisibility; label: string }> = [
  { value: "+", label: "+ Público" },
  { value: "-", label: "- Privado" },
  { value: "#", label: "# Protegido" },
  { value: "~", label: "~ Paquete" },
]

const DIRECTION_OPTIONS: Array<{ value: UmlDirection; label: string }> = [
  { value: "none", label: "Sin dirección" },
  { value: "forward", label: "Origen → destino" },
  { value: "backward", label: "Destino → origen" },
  { value: "both", label: "Bidireccional" },
]

const AGGREGATE_OPTIONS: Array<{ value: UmlAggregateEnd; label: string }> = [
  { value: "target", label: "Destino" },
  { value: "source", label: "Origen" },
]

const LINE_STYLE_OPTIONS: Array<{ value: "solid" | "dashed" | "dotted"; label: string }> = [
  { value: "solid", label: "Continua" },
  { value: "dashed", label: "Discontinua" },
  { value: "dotted", label: "Punteada" },
]

interface UmlPropertiesPanelProps {
  onClose?: () => void
}

function relationKind(edge: DiagramEdge): UmlRelationKind {
  const value = edge.data?.relation ?? "association"
  return isUmlRelationKind(String(value)) ? (value as UmlRelationKind) : "association"
}

function parseParameters(text: string, previous: UmlParameter[]): UmlParameter[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item, index) => {
      const [name, type] = item.split(/:(.*)/s)
      return createUmlParameter({
        id: previous[index]?.id,
        name: (name ?? "arg").trim(),
        type: (type ?? "String").trim() || "String",
      })
    })
}

function swap<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (target < 0 || target >= items.length) return items
  const copy = [...items]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  return copy
}

export function UmlPropertiesPanel({ onClose }: UmlPropertiesPanelProps) {
  const engine = useDiagramStore((state) => state.engine)
  const nodes = useDiagramStore((state) => state.history.present.nodes)
  const edges = useDiagramStore((state) => state.history.present.edges)
  const viewport = useDiagramStore((state) => state.history.present.viewport)
  const updateNodeData = useDiagramStore((state) => state.updateNodeData)
  const updateEdgeData = useDiagramStore((state) => state.updateEdgeData)
  const deleteSelection = useDiagramStore((state) => state.deleteSelection)
  const [tab, setTab] = useState<UmlTab>("general")

  const snapshot = useMemo(() => ({ nodes, edges, viewport }), [nodes, edges, viewport])
  const errors = useMemo(() => validateDiagram(snapshot, engine), [snapshot, engine])
  const selectedNode = nodes.find((node) => node.selected)
  const selectedEdge = edges.find((edge) => edge.selected)

  function patchModel(node: DiagramNode, patch: Partial<UmlClassModel>) {
    const model = getUmlModel(node.data, String(node.type) as UmlClassModel["kind"])
    updateNodeData(node.id, { uml: { ...model, ...patch } })
  }

  function patchRelation(edge: DiagramEdge, patch: Partial<ReturnType<typeof createUmlRelationModel>>) {
    const model = edge.data?.uml ?? createUmlRelationModel()
    updateEdgeData(edge.id, { uml: { ...model, ...patch } })
  }

  function renderGeneral() {
    if (selectedNode) {
      const model = getUmlModel(selectedNode.data, String(selectedNode.type) as UmlClassModel["kind"])
      return (
        <div className="space-y-4">
          <Field label="Nombre">
            <EditableText
              ariaLabel="Nombre de la clase UML"
              value={selectedNode.data.label}
              onCommit={(label) => updateNodeData(selectedNode.id, { label })}
            />
          </Field>
          <Field label="Tipo UML">
            <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs font-medium capitalize">
              {model.kind.replace(/([A-Z])/g, " $1").trim()}
            </p>
          </Field>
          <Field label="Estereotipo" hint="Ej. interface, enumeration, entity">
            <EditableText
              ariaLabel="Estereotipo UML"
              value={model.stereotype ?? ""}
              onCommit={(stereotype) => patchModel(selectedNode, { stereotype })}
            />
          </Field>
          <Field label="Descripción">
            <EditableText
              ariaLabel="Descripción UML"
              multiline
              value={selectedNode.data.description ?? ""}
              onCommit={(description) => updateNodeData(selectedNode.id, { description })}
            />
          </Field>
          <Separator />
          <Button variant="destructive" size="sm" onClick={deleteSelection}>
            <Trash2 /> Eliminar elemento
          </Button>
        </div>
      )
    }

    if (selectedEdge) {
      const kind = relationKind(selectedEdge)
      return (
        <div className="space-y-4">
          <SelectField
            label="Tipo de relación"
            value={kind}
            options={UML_RELATION_DEFINITIONS.map((definition) => ({
              value: definition.kind,
              label: definition.label,
            }))}
            onChange={(relation) => updateEdgeData(selectedEdge.id, { relation })}
          />
          <p className="text-[11px] leading-snug text-muted-foreground">
            {getUmlRelationDefinition(kind).description}
          </p>
          <Field label="Nombre de relación">
            <EditableText
              ariaLabel="Nombre de la relación UML"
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

    return null
  }

  function renderAttributes() {
    if (!selectedNode) return null
    const model = getUmlModel(selectedNode.data, String(selectedNode.type) as UmlClassModel["kind"])
    const isEnum = model.kind === "enum" || model.kind === "enumeration"
    const isPackage = model.kind === "package"

    if (isEnum) {
      return (
        <div className="space-y-3">
          <SectionTitle>Constantes</SectionTitle>
          {model.constants.map((constant, index) => (
            <div key={constant.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
              <Field label={`Constante ${index + 1}`}>
                <EditableText
                  ariaLabel="Nombre de constante"
                  value={constant.name}
                  onCommit={(name) =>
                    patchModel(selectedNode, {
                      constants: model.constants.map((item) =>
                        item.id === constant.id ? { ...item, name } : item,
                      ),
                    })
                  }
                />
              </Field>
              <Field label="Valor">
                <EditableText
                  ariaLabel="Valor de constante"
                  value={constant.value ?? ""}
                  onCommit={(value) =>
                    patchModel(selectedNode, {
                      constants: model.constants.map((item) =>
                        item.id === constant.id ? { ...item, value } : item,
                      ),
                    })
                  }
                />
              </Field>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  patchModel(selectedNode, {
                    constants: model.constants.filter((item) => item.id !== constant.id),
                  })
                }
              >
                <Trash2 /> Eliminar
              </Button>
            </div>
          ))}
          <Button
            size="sm"
            onClick={() =>
              patchModel(selectedNode, {
                constants: [...model.constants, createUmlConstant({ name: `VALUE_${model.constants.length + 1}` })],
              })
            }
          >
            <Plus /> Agregar constante
          </Button>
        </div>
      )
    }

    if (isPackage) {
      return (
        <div className="space-y-2">
          <Field label="Tipos contenidos" hint="Uno por línea">
            <EditableText
              ariaLabel="Tipos contenidos del paquete"
              multiline
              value={model.containedTypes.join("\n")}
              onCommit={(text) =>
                patchModel(selectedNode, {
                  containedTypes: text.split("\n").map((line) => line.trim()).filter(Boolean),
                })
              }
              className="font-mono text-xs"
            />
          </Field>
        </div>
      )
    }

    function patchAttribute(id: string, patch: Partial<UmlAttribute>) {
      patchModel(selectedNode!, {
        attributes: model.attributes.map((attribute) =>
          attribute.id === id ? { ...attribute, ...patch } : attribute,
        ),
      })
    }

    return (
      <div className="space-y-3">
        <SectionTitle>Atributos</SectionTitle>
        {model.attributes.map((attribute, index) => (
          <div key={attribute.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                Atributo {index + 1}
              </span>
              <div className="flex gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Subir atributo"
                  onClick={() => patchModel(selectedNode!, { attributes: swap(model.attributes, index, -1) })}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Bajar atributo"
                  onClick={() => patchModel(selectedNode!, { attributes: swap(model.attributes, index, 1) })}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-destructive"
                  aria-label="Eliminar atributo"
                  onClick={() =>
                    patchModel(selectedNode!, {
                      attributes: model.attributes.filter((item) => item.id !== attribute.id),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <SelectField
              label="Visibilidad"
              value={attribute.visibility}
              options={VISIBILITY_OPTIONS}
              onChange={(visibility) => patchAttribute(attribute.id, { visibility })}
            />
            <Field label="Nombre">
              <EditableText
                ariaLabel="Nombre del atributo"
                value={attribute.name}
                onCommit={(name) => patchAttribute(attribute.id, { name })}
              />
            </Field>
            <Field label="Tipo de dato">
              <EditableText
                ariaLabel="Tipo del atributo"
                value={attribute.type}
                onCommit={(type) => patchAttribute(attribute.id, { type })}
              />
            </Field>
            <Field label="Valor por defecto">
              <EditableText
                ariaLabel="Valor por defecto del atributo"
                value={attribute.defaultValue ?? ""}
                onCommit={(defaultValue) => patchAttribute(attribute.id, { defaultValue })}
              />
            </Field>
            <div className="flex flex-wrap gap-3">
              <CheckboxField
                label="Static"
                checked={attribute.isStatic}
                onChange={(isStatic) => patchAttribute(attribute.id, { isStatic })}
              />
              <CheckboxField
                label="Readonly"
                checked={attribute.isReadOnly}
                onChange={(isReadOnly) => patchAttribute(attribute.id, { isReadOnly })}
              />
            </div>
          </div>
        ))}
        <Button
          size="sm"
          onClick={() =>
            patchModel(selectedNode!, {
              attributes: [...model.attributes, createUmlAttribute()],
            })
          }
        >
          <Plus /> Agregar atributo
        </Button>
      </div>
    )
  }

  function renderMethods() {
    if (!selectedNode) return null
    const model = getUmlModel(selectedNode.data, String(selectedNode.type) as UmlClassModel["kind"])
    if (model.kind === "enum" || model.kind === "enumeration" || model.kind === "package") {
      return (
        <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
          Este tipo de elemento UML no define operaciones.
        </p>
      )
    }

    function patchMethod(id: string, patch: Partial<UmlMethod>) {
      patchModel(selectedNode!, {
        methods: model.methods.map((method) => (method.id === id ? { ...method, ...patch } : method)),
      })
    }

    return (
      <div className="space-y-3">
        <SectionTitle>Operaciones</SectionTitle>
        {model.methods.map((method, index) => (
          <div key={method.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                Operación {index + 1}
              </span>
              <div className="flex gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Subir operación"
                  onClick={() => patchModel(selectedNode!, { methods: swap(model.methods, index, -1) })}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label="Bajar operación"
                  onClick={() => patchModel(selectedNode!, { methods: swap(model.methods, index, 1) })}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-destructive"
                  aria-label="Eliminar operación"
                  onClick={() =>
                    patchModel(selectedNode!, {
                      methods: model.methods.filter((item) => item.id !== method.id),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <SelectField
              label="Visibilidad"
              value={method.visibility}
              options={VISIBILITY_OPTIONS}
              onChange={(visibility) => patchMethod(method.id, { visibility })}
            />
            <Field label="Nombre">
              <EditableText
                ariaLabel="Nombre de la operación"
                value={method.name}
                onCommit={(name) => patchMethod(method.id, { name })}
              />
            </Field>
            <Field label="Parámetros" hint="nombre: Tipo, otro: Tipo">
              <EditableText
                ariaLabel="Parámetros de la operación"
                value={method.parameters.map((parameter) => `${parameter.name}: ${parameter.type}`).join(", ")}
                onCommit={(text) => patchMethod(method.id, { parameters: parseParameters(text, method.parameters) })}
                className="font-mono text-xs"
              />
            </Field>
            <Field label="Tipo de retorno">
              <EditableText
                ariaLabel="Tipo de retorno"
                value={method.returnType}
                onCommit={(returnType) => patchMethod(method.id, { returnType })}
              />
            </Field>
            <div className="flex flex-wrap gap-3">
              <CheckboxField
                label="Static"
                checked={method.isStatic}
                onChange={(isStatic) => patchMethod(method.id, { isStatic })}
              />
              <CheckboxField
                label="Abstract"
                checked={method.isAbstract}
                onChange={(isAbstract) => patchMethod(method.id, { isAbstract })}
              />
            </div>
          </div>
        ))}
        <Button
          size="sm"
          onClick={() =>
            patchModel(selectedNode!, {
              methods: [...model.methods, createUmlMethod()],
            })
          }
        >
          <Plus /> Agregar operación
        </Button>
      </div>
    )
  }

  function renderRelationshipFields(edge: DiagramEdge) {
    const kind = relationKind(edge)
    const model = edge.data?.uml ?? createUmlRelationModel()
    return (
      <div className="space-y-3">
        <SelectField
          label="Relación"
          value={kind}
          options={UML_RELATION_DEFINITIONS.map((definition) => ({
            value: definition.kind,
            label: definition.label,
          }))}
          onChange={(relation) => updateEdgeData(edge.id, { relation })}
        />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Multiplicidad inicial">
            <EditableText
              ariaLabel="Multiplicidad inicial"
              value={model.sourceMultiplicity}
              onCommit={(sourceMultiplicity) => patchRelation(edge, { sourceMultiplicity })}
              placeholder="0..1"
            />
          </Field>
          <Field label="Multiplicidad final">
            <EditableText
              ariaLabel="Multiplicidad final"
              value={model.targetMultiplicity}
              onCommit={(targetMultiplicity) => patchRelation(edge, { targetMultiplicity })}
              placeholder="1..*"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Rol origen">
            <EditableText
              ariaLabel="Rol origen"
              value={model.sourceRole}
              onCommit={(sourceRole) => patchRelation(edge, { sourceRole })}
            />
          </Field>
          <Field label="Rol destino">
            <EditableText
              ariaLabel="Rol destino"
              value={model.targetRole}
              onCommit={(targetRole) => patchRelation(edge, { targetRole })}
            />
          </Field>
        </div>
        <SelectField
          label="Dirección"
          value={model.direction}
          options={DIRECTION_OPTIONS}
          onChange={(direction) => patchRelation(edge, { direction })}
        />
        <SelectField
          label="Extremo agregante"
          value={model.aggregateEnd}
          options={AGGREGATE_OPTIONS}
          onChange={(aggregateEnd) => patchRelation(edge, { aggregateEnd })}
        />
        <p className="text-[10px] leading-snug text-muted-foreground">
          Multiplicidades válidas: 1, 0..1, 1..*, 0..*, *, n, m..n.
        </p>
      </div>
    )
  }

  function renderRelationships() {
    if (selectedEdge) return renderRelationshipFields(selectedEdge)
    if (!selectedNode) return null

    const incident = edges.filter(
      (edge) => edge.source === selectedNode.id || edge.target === selectedNode.id,
    )
    return (
      <div className="space-y-3">
        <SectionTitle>Relaciones del elemento</SectionTitle>
        {incident.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            Conecta este elemento desde el canvas para crear relaciones.
          </p>
        ) : (
          incident.map((edge) => {
            const otherId = edge.source === selectedNode.id ? edge.target : edge.source
            const other = nodes.find((node) => node.id === otherId)
            return (
              <div key={edge.id} className="space-y-2 rounded-lg border bg-slate-50 p-2.5">
                <p className="text-[11px] font-semibold text-slate-700">
                  {getUmlRelationDefinition(relationKind(edge)).label} → {other?.data.label ?? "?"}
                </p>
                {renderRelationshipFields(edge)}
              </div>
            )
          })
        )}
      </div>
    )
  }

  function renderStyle() {
    if (selectedEdge) {
      const model = edgeDataOrCreate(selectedEdge)
      return (
        <div className="space-y-3">
          <SelectField
            label="Estilo de línea"
            value={model.lineStyle}
            options={LINE_STYLE_OPTIONS}
            onChange={(lineStyle) => patchRelation(selectedEdge, { lineStyle })}
          />
          <Field label="Color">
            <input
              aria-label="Color de la relación"
              type="color"
              value={model.color ?? "#64748b"}
              onChange={(event) => patchRelation(selectedEdge, { color: event.target.value })}
              className="h-10 w-full cursor-pointer rounded-md border bg-white p-1"
            />
          </Field>
        </div>
      )
    }
    if (!selectedNode) return null
    const model = getUmlModel(selectedNode.data, String(selectedNode.type) as UmlClassModel["kind"])
    return (
      <div className="space-y-3">
        <SectionTitle>Compartimentos</SectionTitle>
        <CheckboxField
          label="Nombre"
          checked={model.compartments.name}
          onChange={(name) => patchModel(selectedNode, { compartments: { ...model.compartments, name } })}
        />
        <CheckboxField
          label="Atributos"
          checked={model.compartments.attributes}
          onChange={(attributes) => patchModel(selectedNode, { compartments: { ...model.compartments, attributes } })}
        />
        <CheckboxField
          label="Métodos"
          checked={model.compartments.methods}
          onChange={(methods) => patchModel(selectedNode, { compartments: { ...model.compartments, methods } })}
        />
        <Separator />
        <CheckboxField
          label="Colapsado"
          checked={model.collapsed}
          onChange={(collapsed) => patchModel(selectedNode, { collapsed })}
        />
        <CheckboxField
          label="Ajuste automático"
          checked={model.autoSize}
          onChange={(autoSize) => patchModel(selectedNode, { autoSize })}
        />
        <Field label="Color del borde">
          <input
            aria-label="Color del borde UML"
            type="color"
            value={model.color ?? "#cbd5e1"}
            onChange={(event) => patchModel(selectedNode, { color: event.target.value })}
            className="h-10 w-full cursor-pointer rounded-md border bg-white p-1"
          />
        </Field>
        <Field label="Color de cabecera">
          <input
            aria-label="Color de cabecera UML"
            type="color"
            value={model.headerColor ?? "#ffffff"}
            onChange={(event) => patchModel(selectedNode, { headerColor: event.target.value })}
            className="h-10 w-full cursor-pointer rounded-md border bg-white p-1"
          />
        </Field>
      </div>
    )
  }

  function edgeDataOrCreate(edge: DiagramEdge) {
    return edge.data?.uml ?? createUmlRelationModel()
  }

  const hasSelection = Boolean(selectedNode || selectedEdge)
  const tabs: Array<{ id: UmlTab; label: string }> =
    selectedNode
      ? [
          { id: "general", label: "General" },
          { id: "attributes", label: "Attributes" },
          { id: "methods", label: "Methods" },
          { id: "relationships", label: "Relationships" },
          { id: "style", label: "Style" },
        ]
      : [
          { id: "general", label: "General" },
          { id: "relationships", label: "Relationships" },
          { id: "style", label: "Style" },
        ]

  return (
    <div className="flex h-full flex-col bg-white">
      <PanelHeader title="Propiedades UML" subtitle="Editor de clases UML 2.x" onClose={onClose} />
      {hasSelection ? (
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
      ) : null}
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {!hasSelection ? (
          <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
            Selecciona una clase o relación UML para editarla.
          </div>
        ) : (
          <>
            {tab === "general" && renderGeneral()}
            {tab === "attributes" && renderAttributes()}
            {tab === "methods" && renderMethods()}
            {tab === "relationships" && renderRelationships()}
            {tab === "style" && renderStyle()}
          </>
        )}
        <ValidationSummary errors={errors} />
      </div>
    </div>
  )
}
