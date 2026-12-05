import fs from "node:fs";
import path from "node:path";
import { DAMAGE_TYPES, PARTS } from "../catalog";

export const PROMPT_VERSION = "2026-12-04.v1";

let cachedTemplate: string | null = null;

/** Prompt padrão (com {{PARTES}} e {{TIPOS_DE_AVARIA}}), lido de /prompts. */
export function defaultTemplate(): string {
  if (cachedTemplate && process.env.NODE_ENV === "production") return cachedTemplate;
  const file = path.join(process.cwd(), "prompts", "vistoria.system.md");
  cachedTemplate = fs.readFileSync(file, "utf8");
  return cachedTemplate;
}

export const REQUIRED_PLACEHOLDERS = ["{{PARTES}}", "{{TIPOS_DE_AVARIA}}"] as const;

/** Preenche os marcadores com o catálogo de peças e tipos de avaria. */
export function renderTemplate(tpl: string): string {
  const partes = PARTS.map((x) => `- \`${x.code}\` — ${x.name}`).join("\n");
  const tipos = DAMAGE_TYPES.map((x) => `- \`${x.code}\` — ${x.name}: ${x.description}`).join("\n");
  return tpl.replaceAll("{{PARTES}}", partes).replaceAll("{{TIPOS_DE_AVARIA}}", tipos);
}

export function buildSystemPrompt(): string {
  return renderTemplate(defaultTemplate());
}
