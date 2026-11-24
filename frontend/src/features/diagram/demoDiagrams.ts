import { createAwsHaTemplate } from "@/features/diagram/cloud/factories"
import { createErdSeed } from "@/features/diagram/database/factories"
import type { ErdEngine } from "@/features/diagram/database/types"
import { createEdge, createNode } from "@/features/diagram/factories"
import type { DiagramEngineType, DiagramSnapshot } from "@/features/diagram/types"
import { createUmlSeed } from "@/features/diagram/uml/factories"

const INITIAL_VIEWPORT = { x: 0, y: 0, zoom: 1 }

/** Seeds have no viewport; the demo always carries one so it can be exported and reimported. */
function withViewport(snapshot: DiagramSnapshot): DiagramSnapshot {
  return { ...snapshot, viewport: snapshot.viewport ?? INITIAL_VIEWPORT }
}

function createSoftwareArchitectureDemo(): DiagramSnapshot {
  const gateway = createNode("apiGateway", { x: 60, y: 200 }, {
    label: "API Gateway",
    description: "Punto de entrada y autenticación.",
  })
  const orders = createNode("microservice", { x: 340, y: 80 }, {
    label: "Servicio de pedidos",
    description: "Gestiona el ciclo de vida del pedido.",
  })
  const billing = createNode("microservice", { x: 340, y: 330 }, {
    label: "Servicio de facturación",
    description: "Emite comprobantes y registra cobros.",
  })
  const database = createNode("database", { x: 660, y: 80 }, {
    label: "Base de datos",
    description: "Persistencia transaccional.",
  })
  const events = createNode("queue", { x: 660, y: 330 }, {
    label: "Cola de eventos",
    description: "Mensajería asíncrona entre servicios.",
  })

  return withViewport({
    nodes: [gateway, orders, billing, database, events],
    edges: [
      createEdge({ source: gateway.id, target: orders.id }, "flow", "REST"),
      createEdge({ source: gateway.id, target: billing.id }, "flow", "REST"),
      createEdge({ source: orders.id, target: database.id }, "flow", "SQL"),
      createEdge({ source: orders.id, target: events.id }, "flow", "Pedido creado"),
      createEdge({ source: events.id, target: billing.id }, "flow", "Facturar"),
    ],
    viewport: INITIAL_VIEWPORT,
  })
}

function createMindMapDemo(): DiagramSnapshot {
  const central = createNode("centralTopic", { x: 420, y: 240 }, {
    label: "Lanzamiento de producto",
  })
  const discovery = createNode("topic", { x: 100, y: 80 }, { label: "Investigación" })
  const delivery = createNode("topic", { x: 720, y: 80 }, { label: "Entrega" })
  const feedback = createNode("topic", { x: 420, y: 460 }, { label: "Feedback" })
  const interviews = createNode("subtopic", { x: 40, y: 260 }, { label: "Entrevistas" })
  const prototype = createNode("subtopic", { x: 840, y: 260 }, { label: "Prototipo" })
  const support = createNode("subtopic", { x: 300, y: 600 }, { label: "Soporte" })

  return withViewport({
    nodes: [central, discovery, delivery, feedback, interviews, prototype, support],
    edges: [
      createEdge({ source: central.id, target: discovery.id }, "mindMap", "qué validar"),
      createEdge({ source: central.id, target: delivery.id }, "mindMap", "cómo entregar"),
      createEdge({ source: central.id, target: feedback.id }, "mindMap", "qué medir"),
      createEdge({ source: discovery.id, target: interviews.id }, "mindMap", "usuarios"),
      createEdge({ source: delivery.id, target: prototype.id }, "mindMap", "iterar"),
      createEdge({ source: feedback.id, target: support.id }, "mindMap", "incidencias"),
    ],
    viewport: INITIAL_VIEWPORT,
  })
}

function createGenericDemo(): DiagramSnapshot {
  const idea = createNode("generic", { x: 60, y: 180 }, {
    label: "Idea",
    kindLabel: "Entrada",
  })
  const analysis = createNode("generic", { x: 340, y: 180 }, {
    label: "Análisis",
    kindLabel: "Proceso",
  })
  const result = createNode("generic", { x: 620, y: 180 }, {
    label: "Resultado",
    kindLabel: "Salida",
  })

  return withViewport({
    nodes: [idea, analysis, result],
    edges: [
      createEdge({ source: idea.id, target: analysis.id }, "flow", "documentar"),
      createEdge({ source: analysis.id, target: result.id }, "flow", "decidir"),
    ],
    viewport: INITIAL_VIEWPORT,
  })
}

/**
 * Returns a valid, editable example for the current engine.
 * IDs are generated per call so loading the example twice never reuses node or edge IDs.
 */
export function createDemoDiagram(
  engine: DiagramEngineType,
  erdEngine: ErdEngine = "POSTGRESQL",
): DiagramSnapshot {
  switch (engine) {
    case "SOFTWARE_ARCHITECTURE":
      return createSoftwareArchitectureDemo()
    case "UML_CLASS":
      return withViewport(createUmlSeed())
    case "MIND_MAP":
      return createMindMapDemo()
    case "GENERIC":
      return createGenericDemo()
    case "CLOUD_INFRASTRUCTURE":
      return withViewport(createAwsHaTemplate())
    case "DATABASE_ERD":
      return withViewport(createErdSeed(erdEngine))
  }
}
