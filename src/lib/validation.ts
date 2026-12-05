import { DAMAGE_TYPES, PARTS } from "./catalog";
import type { VistoriaResult } from "./ai/schema";
import { severityRank } from "./routing";

export type DamageInput = {
  part_code: string;
  damage_type: string;
  severity: "leve" | "moderada" | "grave";
  depth?: string | null;
  extent?: string | null;
  description?: string | null;
  photo_index: number;
  confidence?: number | null;
  repair_action?: string | null;
};

const partName = (c: string) => PARTS.find((p) => p.code === c)?.name ?? c;
const typeName = (c: string) => DAMAGE_TYPES.find((t) => t.code === c)?.name ?? c;

/** Compara a análise original da IA com a versão validada pelo perito e gera lições em texto. */
export function diffAgainstAi(ai: VistoriaResult | null, temDanos: boolean, damages: DamageInput[]): string[] {
  if (!ai) return [];
  const notes: string[] = [];

  if (ai.tem_danos !== temDanos) {
    notes.push(
      `A IA disse "${ai.tem_danos ? "há danos" : "sem danos"}" mas o perito corrigiu para "${temDanos ? "há danos" : "sem danos"}".`,
    );
  }

  const aiBy = new Map(ai.avarias.map((a) => [`${a.peca}|${a.tipo}`, a]));
  const humanBy = new Map(damages.map((d) => [`${d.part_code}|${d.damage_type}`, d]));
  const humanParts = new Set(damages.map((d) => d.part_code));
  const aiParts = new Set(ai.avarias.map((a) => a.peca));

  for (const a of ai.avarias) {
    const h = humanBy.get(`${a.peca}|${a.tipo}`);
    if (h) {
      if (h.severity !== a.gravidade)
        notes.push(`Em ${partName(a.peca)} (${typeName(a.tipo)}): a IA disse gravidade ${a.gravidade}, o perito corrigiu para ${h.severity}.`);
    } else if (humanParts.has(a.peca)) {
      const other = damages.find((d) => d.part_code === a.peca)!;
      notes.push(`Em ${partName(a.peca)}: a IA classificou como ${typeName(a.tipo)} (${a.gravidade}), o perito corrigiu para ${typeName(other.damage_type)} (${other.severity}).`);
    } else {
      notes.push(`A IA apontou ${typeName(a.tipo)} em ${partName(a.peca)}, mas o perito removeu (falso positivo).`);
    }
  }
  for (const d of damages) {
    if (!aiBy.has(`${d.part_code}|${d.damage_type}`) && !aiParts.has(d.part_code)) {
      notes.push(`A IA não viu ${typeName(d.damage_type)} (${d.severity}) em ${partName(d.part_code)}; o perito adicionou.`);
    }
  }
  return notes.slice(0, 8);
}

export function overallSeverity(damages: DamageInput[]): "nenhuma" | "leve" | "moderada" | "grave" {
  if (damages.length === 0) return "nenhuma";
  return damages.reduce<"leve" | "moderada" | "grave">(
    (acc, d) => (severityRank(d.severity) > severityRank(acc) ? d.severity : acc),
    "leve",
  );
}
