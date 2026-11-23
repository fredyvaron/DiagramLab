import { useEffect, useState } from "react"
import { Cloud } from "lucide-react"

import { cn } from "@/lib/utils"

interface CloudIconProps {
  path?: string
  name: string
  className?: string
}

export function CloudIcon({ path, name, className }: CloudIconProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => setFailed(false), [path])

  if (!path || failed) {
    return (
      <span
        role="img"
        aria-label={`${name} (icono neutral)`}
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500",
          className,
        )}
      >
        <Cloud className="h-4 w-4" aria-hidden />
        <span className="sr-only">{name}</span>
      </span>
    )
  }

  return (
    <img
      src={path}
      alt={name}
      aria-label={name}
      className={cn("shrink-0 object-contain", className)}
      onError={() => setFailed(true)}
    />
  )
}
