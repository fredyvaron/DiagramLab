import { Link } from "react-router-dom"
import { ArrowRight, BookOpen, LifeBuoy, MessageCircleQuestion } from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface SupportTopic {
  id: string
  icon: LucideIcon
  title: string
  description: string
  cta: string
  href: string
  internal?: boolean
}

const SUPPORT_EMAIL = "soporte@diagramlab.io"

const topics: SupportTopic[] = [
  {
    id: "t1",
    icon: BookOpen,
    title: "Guía de inicio",
    description: "Crea tu primer diagrama y navega por el lienzo.",
    cta: "Ver plantillas",
    href: "/templates",
    internal: true,
  },
  {
    id: "t2",
    icon: MessageCircleQuestion,
    title: "Preguntas frecuentes",
    description: "Respuestas sobre tipos de diagrama y colaboración.",
    cta: "Enviar pregunta",
    href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Pregunta sobre DiagramLab")}`,
  },
  {
    id: "t3",
    icon: LifeBuoy,
    title: "Contactar soporte",
    description: "Cuéntanos qué necesitas y te ayudaremos.",
    cta: "Escribir a soporte",
    href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Soporte DiagramLab")}`,
  },
]

export function SupportPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Ayuda y soporte</h1>
        <p className="mt-1 text-sm text-muted-foreground">Recursos para aprovechar DiagramLab.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {topics.map(({ id, icon: Icon, title, description, cta, href, internal }) => (
          <Card key={id} className="transition-shadow hover:shadow-glow">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="link" className="h-auto p-0">
                {internal ? (
                  <Link to={href}>
                    {cta} <ArrowRight />
                  </Link>
                ) : (
                  <a href={href}>
                    {cta} <ArrowRight />
                  </a>
                )}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div>
            <p className="text-sm font-semibold">¿Necesitas una respuesta directa?</p>
            <p className="text-sm text-muted-foreground">
              Escríbenos a{" "}
              <a className="font-medium text-primary hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>
          <Button asChild variant="outline">
            <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Ayuda con DiagramLab")}`}>
              Abrir correo
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
