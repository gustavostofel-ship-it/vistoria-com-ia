import fs from "node:fs";
import path from "node:path";
import { DAMAGE_TYPES, PARTS } from "../catalog";

export const PROMPT_VERSION = "2026-12-04.v1";

let cached: string | null = null;

export function buildSystemPrompt(): string {
  if (cached && process.env.NODE_ENV === "production") return cached;
  const file = path.join(process.cwd(), "prompts", "vistoria.system.md");
  const tpl = fs.readFileSync(file, "utf8");

  const partes = PARTS.map((x) => `- \`${x.code}\` — ${x.name}`).join("\n");
  const tipos = DAMAGE_TYPES.map((x) => `- \`${x.code}\` — ${x.name}: ${x.description}`).join("\n");

  cached = tpl.replace("{{PARTES}}", partes).replace("{{TIPOS_DE_AVARIA}}", tipos);
  return cached;
}
