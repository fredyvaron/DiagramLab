import { Database, Layers3, LayoutTemplate, UsersRound } from "lucide-react"

import { Card } from "@/components/ui/card"
import { mockStats } from "@/data/mock"

const ICONS = {
  layers: Layers3,
  layout: LayoutTemplate,
  users: UsersRound,
  disk: Database,
} as const

const TONES = {
  layers: "bg-indigo-50 text-indigo-600",
  layout: "bg-violet-50 text-violet-600",
  users: "bg-sky-50 text-sky-600",
  disk: "bg-emerald-50 text-emerald-600",
} as const

export function StatCards() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {mockStats.map((stat) => {
        const Icon = ICONS[stat.icon]
        return (
          <Card key={stat.id} className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight">{stat.value}</p>
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${TONES[stat.icon]}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{stat.change}</p>
          </Card>
        )
      })}
    </div>
  )
}
