import type { NodeTypes } from "@xyflow/react"

import {
  ApiGatewayNode,
  CloudComponentNode,
  DatabaseNode,
  ExternalApiNode,
  MicroserviceNode,
  QueueNode,
  ServerNode,
} from "@/components/diagram/nodes/architectureNodes"
import {
  CloudBoundaryNode,
  CloudConnectorNode,
  CloudGroupNode,
  CloudResourceNode,
} from "@/components/diagram/nodes/cloudNodes"
import { GenericNode, CentralTopicNode, SubtopicNode, TopicNode } from "@/components/diagram/nodes/mindMapNodes"
import {
  ErdDatabaseNode,
  ErdFunctionNode,
  ErdIndexNode,
  ErdMaterializedViewNode,
  ErdSchemaNode,
  ErdStoredProcedureNode,
  ErdTableNode,
  ErdTriggerNode,
  ErdViewNode,
} from "@/components/diagram/nodes/erdNodes"
import {
  AbstractClassNode,
  ClassNode,
  EnumNode,
  EnumerationNode,
  InterfaceNode,
  PackageNode,
} from "@/components/diagram/nodes/umlNodes"

export const diagramNodeTypes = {
  apiGateway: ApiGatewayNode,
  microservice: MicroserviceNode,
  database: DatabaseNode,
  externalApi: ExternalApiNode,
  queue: QueueNode,
  server: ServerNode,
  cloudComponent: CloudComponentNode,
  class: ClassNode,
  interface: InterfaceNode,
  abstractClass: AbstractClassNode,
  enum: EnumNode,
  enumeration: EnumerationNode,
  package: PackageNode,
  erdDatabase: ErdDatabaseNode,
  erdSchema: ErdSchemaNode,
  erdTable: ErdTableNode,
  erdView: ErdViewNode,
  erdMaterializedView: ErdMaterializedViewNode,
  erdStoredProcedure: ErdStoredProcedureNode,
  erdFunction: ErdFunctionNode,
  erdTrigger: ErdTriggerNode,
  erdIndex: ErdIndexNode,
  centralTopic: CentralTopicNode,
  topic: TopicNode,
  subtopic: SubtopicNode,
  generic: GenericNode,
  cloudResource: CloudResourceNode,
  cloudBoundary: CloudBoundaryNode,
  cloudGroup: CloudGroupNode,
  cloudConnector: CloudConnectorNode,
} as unknown as NodeTypes
