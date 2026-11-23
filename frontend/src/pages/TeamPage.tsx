import { Mail, MoreHorizontal, UserPlus } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

const members = [
  { id: "m1", name: "Alex Rivera", email: "alex@diagramlab.io", role: "Owner", initials: "AR" },
  { id: "m2", name: "María Chen", email: "maria@diagramlab.io", role: "Editor", initials: "MC" },
  { id: "m3", name: "Jorge López", email: "jorge@diagramlab.io", role: "Viewer", initials: "JL" },
]

export function TeamPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Equipo</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Personas con acceso a tu espacio de trabajo.
          </p>
        </div>
        <Button className="shrink-0">
          <UserPlus /> Invitar miembro
        </Button>
      </div>

      <Card className="divide-y">
        {members.map((member) => (
          <div key={member.id} className="flex items-center gap-3 p-4">
            <Avatar className="h-10 w-10">
              <AvatarFallback>{member.initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{member.name}</p>
              <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                <Mail className="h-3 w-3" /> {member.email}
              </p>
            </div>
            <Badge variant="outline">{member.role}</Badge>
            <Button variant="ghost" size="icon" aria-label="Opciones del miembro">
              <MoreHorizontal />
            </Button>
          </div>
        ))}
      </Card>
    </div>
  )
}
