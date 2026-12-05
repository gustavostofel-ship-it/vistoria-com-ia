import type { PhaseSlug } from "./catalog";
import type { VistoriaResult } from "./ai/schema";

const ORDER = ["nenhuma", "leve", "moderada", "grave"] as const;
export const severityRank = (s: string | null | undefined) => (s ? ORDER.indexOf(s as (typeof ORDER)[number]) : -1);

export type RouteDecision = { phase: PhaseSlug; reason: string; autoApprove: boolean };

/**
 * Regra de fase determinística (no código, não no prompt): testável e fácil de mudar.
 *  - Avaria detectada  → Revisão humana (um perito valida a análise).
 *  - Nenhuma avaria    → aprovada automaticamente e Finalizado, com a descrição completa da IA.
 */
export function decidePhase(r: VistoriaResult): RouteDecision {
  if (r.tem_danos) {
    return { phase: "revisao", reason: "Avarias detectadas: aguardando validação humana", autoApprove: false };
  }
  return { phase: "finalizado", reason: "Nenhuma avaria detectada: aprovada automaticamente", autoApprove: true };
}

/** Antifraude: compara gravidade declarada pelo cliente com a da IA (que não vê a declaração). */
export function hasDivergence(declared: string | null, ai: string | null): boolean {
  if (!declared || !ai) return false;
  return Math.abs(severityRank(declared) - severityRank(ai)) >= 1;
}
