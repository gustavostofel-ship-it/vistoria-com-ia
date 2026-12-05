import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt } from "./prompt";
import { Vistoria, vistoriaJsonSchema, type VistoriaResult } from "./schema";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const TOOL_NAME = "registrar_vistoria";

export type AnalysisOutput = {
  result: VistoriaResult;
  usage: { input: number; output: number };
  latencyMs: number;
  model: string;
};

export type AnalyzeOptions = {
  note?: string;
  /** Prompt de sistema já renderizado. Padrão: prompt do arquivo. */
  system?: string;
  /** Modelo. Padrão: ANTHROPIC_MODEL. */
  model?: string;
};

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

/** Analisa 1..12 fotos (JPEG) e devolve o laudo estruturado e validado. */
export async function analyzeImages(images: Buffer[], opts: AnalyzeOptions = {}): Promise<AnalysisOutput> {
  if (images.length === 0) throw new Error("Nenhuma foto para analisar.");
  if (images.length > 12) throw new Error("Máximo de 12 fotos por vistoria.");

  const model = opts.model || MODEL;
  const system = opts.system ?? buildSystemPrompt();

  const content: Anthropic.ContentBlockParam[] = [];
  images.forEach((buf, i) => {
    content.push({ type: "text", text: `Foto ${i + 1}:` });
    content.push({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: buf.toString("base64") },
    });
  });
  content.push({
    type: "text",
    text:
      `Analise as ${images.length} foto(s) acima (numeradas de 1 a ${images.length}) e chame a ferramenta ${TOOL_NAME}.` +
      (opts.note ? `\nObservação do operador: ${opts.note}` : ""),
  });

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    try {
      const res = await getClient().messages.create({
        model,
        max_tokens: 6000,
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        tools: [
          {
            name: TOOL_NAME,
            description: "Registra o laudo estruturado da vistoria veicular.",
            input_schema: vistoriaJsonSchema() as Anthropic.Tool.InputSchema,
          },
        ],
        tool_choice: { type: "tool", name: TOOL_NAME },
        messages: [{ role: "user", content }],
      });

      const block = res.content.find((b) => b.type === "tool_use");
      if (!block || block.type !== "tool_use") throw new Error("A IA não retornou o laudo estruturado.");

      const parsed = Vistoria.parse(block.input);
      // Coerência: tem_danos deve bater com a lista.
      parsed.tem_danos = parsed.avarias.length > 0;
      if (!parsed.tem_danos) parsed.gravidade_geral = "nenhuma";

      return {
        result: parsed,
        usage: { input: res.usage.input_tokens, output: res.usage.output_tokens },
        latencyMs: Date.now() - started,
        model,
      };
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
