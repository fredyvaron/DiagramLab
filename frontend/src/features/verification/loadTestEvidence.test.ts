import { describe, expect, it } from "vitest"

import { formatMetric, loadTestEvidence } from "./loadTestEvidence"

describe("evidencia de la prueba de estrés", () => {
  it("mantiene coherentes iteraciones, peticiones y checks", () => {
    expect(loadTestEvidence.requests).toBe(loadTestEvidence.iterations * 10)
    expect(loadTestEvidence.checksTotal).toBe(loadTestEvidence.requests)
    expect(loadTestEvidence.checksPassed).toBe(loadTestEvidence.checksTotal)
  })

  it("refleja que los umbrales se cumplieron", () => {
    expect(loadTestEvidence.p95Ms).toBeLessThan(loadTestEvidence.p95LimitMs)
    expect(loadTestEvidence.failureRate).toBe(0)
    expect(loadTestEvidence.thresholds).toHaveLength(3)
  })

  it("incluye el comando y el resultado en la salida completa", () => {
    expect(loadTestEvidence.output).toContain(loadTestEvidence.command)
    expect(loadTestEvidence.output).toContain("31690 out of 31690")
    expect(loadTestEvidence.output).toContain("p(95)=478.71ms")
  })

  it("formatea las métricas con separador de miles", () => {
    expect(formatMetric(31690)).toBe("31.690")
  })
})
