import type { DiagramProject, DiagramTemplate } from "@/types/diagram"

export const mockUser = {
  name: "Alex Rivera",
  email: "alex@diagramlab.io",
  initials: "AR",
  plan: "Pro",
}

export const mockProjects: DiagramProject[] = [
  {
    id: "prj-001",
    name: "Plataforma de pagos",
    type: "architecture",
    description: "Arquitectura de microservicios y colas de eventos.",
    updatedAt: "Hace 2 horas",
    owner: "Alex Rivera",
    collaborators: 4,
    accent: "indigo",
  },
  {
    id: "prj-002",
    name: "Modelo de dominio",
    type: "uml",
    description: "Clases principales del dominio de facturación.",
    updatedAt: "Ayer",
    owner: "Alex Rivera",
    collaborators: 2,
    accent: "violet",
  },
  {
    id: "prj-003",
    name: "Mapa de onboarding",
    type: "concept",
    description: "Conceptos clave del proceso de alta de usuarios.",
    updatedAt: "Hace 3 días",
    owner: "María Chen",
    collaborators: 6,
    accent: "sky",
  },
  {
    id: "prj-004",
    name: "Ingesta de datos",
    type: "architecture",
    description: "Pipeline de ingestión y procesamiento de eventos.",
    updatedAt: "Hace 5 días",
    owner: "Alex Rivera",
    collaborators: 3,
    accent: "emerald",
  },
]

export const mockTemplates: DiagramTemplate[] = [
  {
    id: "tpl-001",
    name: "Arquitectura de microservicios",
    type: "architecture",
    description: "Servicios, API Gateway y bus de eventos.",
    category: "Arquitectura",
    popular: true,
  },
  {
    id: "tpl-002",
    name: "Diagrama de clases UML",
    type: "uml",
    description: "Entidades, relaciones y multiplicidades.",
    category: "UML",
  },
  {
    id: "tpl-003",
    name: "Mapa conceptual",
    type: "concept",
    description: "Ideas centrales y nodos relacionados.",
    category: "Conceptual",
    popular: true,
  },
  {
    id: "tpl-004",
    name: "Arquitectura en capas",
    type: "architecture",
    description: "Presentación, dominio, aplicación e infraestructura.",
    category: "Arquitectura",
  },
  {
    id: "tpl-005",
    name: "Diagrama de secuencia",
    type: "uml",
    description: "Interacción entre actores y sistema.",
    category: "UML",
  },
  {
    id: "tpl-006",
    name: "Flujo de usuario",
    type: "process",
    description: "Estados y decisiones de un proceso.",
    category: "Negocio",
  },
  {
    id: "tpl-007",
    name: "HA en AWS multi-zona",
    type: "infrastructure",
    description: "ALB, Target Group, Auto Scaling Group y EC2 en tres zonas.",
    category: "Infraestructura",
    popular: true,
  },
  {
    id: "tpl-008",
    name: "HA en Google Cloud multi-zona",
    type: "infrastructure",
    description: "Load Balancer, Health Check, MIG e instancias en tres zonas.",
    category: "Infraestructura",
  },
]

export const mockStats = [
  { id: "stat-1", label: "Diagramas", value: "24", change: "+3 este mes", icon: "layers" },
  { id: "stat-2", label: "Plantillas usadas", value: "12", change: "+2 este mes", icon: "layout" },
  { id: "stat-3", label: "Colaboradores", value: "8", change: "2 activos", icon: "users" },
  { id: "stat-4", label: "Almacenamiento", value: "68%", change: "6.8 GB de 10 GB", icon: "disk" },
] as const
