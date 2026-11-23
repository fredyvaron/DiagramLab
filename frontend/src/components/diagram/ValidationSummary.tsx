import { cn } from "@/lib/utils"

interface ValidationSummaryProps {
  errors: string[]
}

export function ValidationSummary({ errors }: ValidationSummaryProps) {
  return (
    <section
      className={cn(
        "rounded-lg border p-3",
        errors.length ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50",
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Validación
      </p>
      {errors.length === 0 ? (
        <p className="mt-1 text-xs text-emerald-700">El diagrama es válido.</p>
      ) : (
        <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-amber-800">
          {errors.slice(0, 3).map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
