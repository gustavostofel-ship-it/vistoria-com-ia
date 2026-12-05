import crypto from "node:crypto";
import { defaultTemplate, PROMPT_VERSION, renderTemplate } from "./ai/prompt";
import { db } from "./supabase";

export const MODELS = [
  { id: "claude-haiku-5-5", label: "Haiku 5.5 — barato, bom para testar prompts" },
  { id: "claude-sonnet-5-5", label: "Sonnet 5.5 — equilíbrio entre custo e qualidade" },
  { id: "claude-opus-5-5", label: "Opus 5.5 — máxima qualidade" },
] as const;

export type Severity = "leve" | "moderada" | "grave";

export type AiSettings = {
  instructions: string | null;
  model: string | null;
  review_confidence: number;
  auto_budget_max_severity: Severity;
  use_corrections: boolean;
  corrections_limit: number;
  updated_at: string | null;
};

function envDefaults(): AiSettings {
  return {
    instructions: null,
    model: null,
    review_confidence: Number(process.env.REVIEW_CONFIDENCE ?? 0.7),
    auto_budget_max_severity: (process.env.AUTO_BUDGET_MAX_SEVERITY as Severity) ?? "moderada",
    use_corrections: false,
    corrections_limit: 10,
    updated_at: null,
  };
}

/** Lê a configuração salva na plataforma. Se a tabela não existir ainda, usa os padrões do ambiente. */
export async function getSettings(): Promise<{ settings: AiSettings; persisted: boolean }> {
  try {
    const { data, error } = await db().from("ai_settings").select("*").eq("id", 1).maybeSingle();
    if (error || !data) return { settings: envDefaults(), persisted: false };
    return {
      persisted: true,
      settings: {
        instructions: data.instructions ?? null,
        model: data.model ?? null,
        review_confidence: Number(data.review_confidence),
        auto_budget_max_severity: data.auto_budget_max_severity,
        use_corrections: !!data.use_corrections,
        corrections_limit: Number(data.corrections_limit ?? 10),
        updated_at: data.updated_at ?? null,
      },
    };
  } catch {
    return { settings: envDefaults(), persisted: false };
  }
}

/** Lições aprendidas: o que peritos humanos corrigiram nas análises anteriores da IA. */
export async function getCorrections(limit: number): Promise<string[]> {
  try {
    const { data } = await db()
      .from("inspections")
      .select("correction_notes")
      .eq("validation_status", "corrigida")
      .order("validated_at", { ascending: false })
      .limit(Math.max(1, Math.min(limit, 50)));
    return (data ?? []).flatMap((r) => (r.correction_notes as string[] | null) ?? []).slice(0, limit * 3);
  } catch {
    return [];
  }
}

export const hashText = (s: string) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 8);

/** Monta o prompt final que vai para a IA e uma etiqueta de versão para auditoria. */
export async function resolvePrompt(settings: AiSettings, draftTemplate?: string) {
  const template = draftTemplate ?? settings.instructions ?? defaultTemplate();
  let system = renderTemplate(template);
  if (settings.use_corrections) {
    const lessons = await getCorrections(settings.corrections_limit);
    if (lessons.length) {
      system +=
        "\n\n# Correções recentes feitas por peritos humanos (aprenda com elas e evite repetir esses erros)\n" +
        lessons.map((l) => `- ${l}`).join("\n");
    }
  }
  const version = draftTemplate || settings.instructions ? `custom-${hashText(template)}` : PROMPT_VERSION;
  return { system, version };
}
