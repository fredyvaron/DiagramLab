import { Activity, ChevronRight } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { formatMetric, loadTestEvidence } from "@/features/verification/loadTestEvidence"

/**
 * Evidencia legible de la prueba de estrés local. Se muestra en la parte superior
 * de la aplicación; el detalle se abre solo cuando el usuario lo solicita.
 */
export function LoadTestEvidence({ compact = false }: { compact?: boolean }) {
  const evidence = loadTestEvidence
  const checkRate = (evidence.checksPassed / evidence.checksTotal) * 100

  if (compact) {
    return (
      <details
        data-testid="load-test-evidence"
        className="group shrink-0 border-b border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs text-emerald-900 sm:px-5"
      >
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <Activity className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          <span className="font-semibold">Verificación de carga</span>
          <span className="text-emerald-800/80">
            Local · {evidence.maxVus} VUs · checks {checkRate.toFixed(0)} % · p95 {evidence.p95Ms} ms
          </span>
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <pre className="my-2 max-h-72 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">
          {evidence.output}
        </pre>
        <p className="pb-1 font-mono text-[11px] text-emerald-800">{evidence.command}</p>
      </details>
    )
  }

  return (
    <section
      aria-label="Evidencia de prueba de carga"
      data-testid="load-test-evidence"
      className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Activity className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-emerald-950">Verificación de carga</h2>
        <Badge variant="secondary" className="border-emerald-200 bg-white text-emerald-800">
          Local · {evidence.maxVus} VUs
        </Badge>
        <span className="text-xs text-emerald-800/80">
          {evidence.executedAt} · {evidence.tool} · {evidence.duration}
        </span>
      </div>

      <p className="mt-1.5 truncate font-mono text-xs text-emerald-900" title={evidence.command}>
        {evidence.command}
      </p>

      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-emerald-200 bg-white/80 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-emerald-800/80">Checks</dt>
          <dd className="text-sm font-semibold text-emerald-950">
            {formatMetric(evidence.checksPassed)} / {formatMetric(evidence.checksTotal)}
          </dd>
          <dd className="text-[11px] text-emerald-700">{checkRate.toFixed(0)} % correctos</dd>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-white/80 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-emerald-800/80">Latencia p95</dt>
          <dd className="text-sm font-semibold text-emerald-950">{evidence.p95Ms} ms</dd>
          <dd className="text-[11px] text-emerald-700">objetivo &lt; {evidence.p95LimitMs} ms</dd>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-white/80 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-emerald-800/80">Errores HTTP</dt>
          <dd className="text-sm font-semibold text-emerald-950">{evidence.failureRate} %</dd>
          <dd className="text-[11px] text-emerald-700">0 respuestas fallidas</dd>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-white/80 px-3 py-2">
          <dt className="text-[11px] uppercase tracking-wide text-emerald-800/80">Carga sostenida</dt>
          <dd className="text-sm font-semibold text-emerald-950">{evidence.maxVus} VUs</dd>
          <dd className="text-[11px] text-emerald-700">
            {formatMetric(evidence.requests)} peticiones · {evidence.throughputPerSecond}/s
          </dd>
        </div>
      </dl>

      <details className="group mt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-xs font-medium text-emerald-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
          Ver salida completa de k6 y umbrales
        </summary>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-emerald-900">
          {evidence.thresholds.map((threshold) => (
            <li key={threshold.name}>
              <span className="font-mono">{threshold.name}</span> {threshold.criterion} →{" "}
              <span className="font-semibold">{threshold.result}</span>
            </li>
          ))}
        </ul>
        <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">
          {evidence.output}
        </pre>
        <p className="mt-2 text-[11px] text-emerald-800/80">
          Resultado local; no equivale a una prueba contra GCP ni a producción.
        </p>
      </details>
    </section>
  )
}
