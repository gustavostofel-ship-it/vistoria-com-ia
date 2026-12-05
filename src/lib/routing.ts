import type { PhaseSlug } from "./catalog";
import type { VistoriaResult } from "./ai/schema";

const ORDER = ["nenhuma", "leve", "moderada", "grave"] as const;
export const severityRank = (s: string | null | undefined) => (s ? ORDER.indexOf(s as (typeof ORDER)[number]) : -1);

/**
 * Regra de fase determinística (no código, não no prompt): testável e fácil de mudar.
 * Dúvida, dano grave ou risco de segurança → olho humano. Dano comum → orçamento. Sem dano → finalizado.
 */
export function decidePhase(r: VistoriaResult): { phase: PhaseSlug; reason: string } {
  const minConf = Number(process.env.REVIEW_CONFIDENCE ?? 0.7);
  const maxAuto = process.env.AUTO_BUDGET_MAX_SEVERITY ?? "moderada";

  if (!r.qualidade_fotos.adequada)
    return { phase: "revisao", reason: `Fotos inadequadas: ${r.qualidade_fotos.problemas.join("; ") || "sem detalhes"}` };
  if (r.requer_revisao_humana) return { phase: "revisao", reason: r.motivo_revisao ?? "IA pediu revisão humana" };
  if (r.confianca_geral < minConf)
    return { phase: "revisao", reason: `Confiança baixa (${Math.round(r.confianca_geral * 100)}%)` };
  if (r.possivel_risco_seguranca) return { phase: "revisao", reason: "Possível risco de segurança" };
  if (severityRank(r.gravidade_geral) > severityRank(maxAuto))
    return { phase: "revisao", reason: `Gravidade ${r.gravidade_geral} exige conferência humana` };
  if (r.tem_danos) return { phase: "orcamento", reason: "Danos detectados" };
  return { phase: "finalizado", reason: "Nenhum dano detectado" };
}

/** Antifraude: compara gravidade declarada pelo cliente com a da IA (que não vê a declaração). */
export function hasDivergence(declared: string | null, ai: string | null): boolean {
  if (!declared || !ai) return false;
  return Math.abs(severityRank(declared) - severityRank(ai)) >= 1;
}
