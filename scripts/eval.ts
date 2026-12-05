// Avalia o prompt contra casos rotulados por humanos. Rode a cada mudança em prompts/vistoria.system.md.
//   npm run eval            -> todos os casos em eval/cases/*
//   npm run eval -- onix-01 -> só um caso
// Estrutura de cada caso: eval/cases/<nome>/case.json + fotos .jpg/.png (veja eval/README.md)
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { analyzeImages } from "../src/lib/ai/analyze";
import { PROMPT_VERSION } from "../src/lib/ai/prompt";
import { severityRank } from "../src/lib/routing";

type Expected = {
  tem_danos: boolean;
  gravidade_geral: "nenhuma" | "leve" | "moderada" | "grave";
  avarias: { peca: string; tipo?: string }[];
};
type Case = { photos: string[]; expected: Expected };

const root = path.join(process.cwd(), "eval", "cases");
const only = process.argv[2];
const dirs = fs.existsSync(root)
  ? fs.readdirSync(root).filter((d) => !d.startsWith("_") && fs.existsSync(path.join(root, d, "case.json")) && (!only || d === only))
  : [];

if (dirs.length === 0) {
  console.log("Nenhum caso encontrado em eval/cases. Veja eval/README.md.");
  process.exit(0);
}

let sevOk = 0, dmgOk = 0, tp = 0, fp = 0, fn = 0, typeOk = 0, typeTotal = 0, tokens = 0;
const rows: string[] = [];

for (const d of dirs) {
  const c: Case = JSON.parse(fs.readFileSync(path.join(root, d, "case.json"), "utf8"));
  const imgs = await Promise.all(
    c.photos.map((f) =>
      sharp(fs.readFileSync(path.join(root, d, f)))
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer(),
    ),
  );
  const { result: r, usage } = await analyzeImages(imgs);
  tokens += usage.input + usage.output;

  const exp = c.expected;
  const gotParts = new Set(r.avarias.map((a) => a.peca));
  const expParts = new Set(exp.avarias.map((a) => a.peca));
  const hit = [...expParts].filter((x) => gotParts.has(x)).length;
  tp += hit;
  fn += expParts.size - hit;
  fp += [...gotParts].filter((x) => !expParts.has(x)).length;

  for (const e of exp.avarias) {
    if (!e.tipo) continue;
    typeTotal++;
    if (r.avarias.some((a) => a.peca === e.peca && a.tipo === e.tipo)) typeOk++;
  }

  const sevExact = r.gravidade_geral === exp.gravidade_geral;
  if (sevExact) sevOk++;
  if (r.tem_danos === exp.tem_danos) dmgOk++;
  rows.push(
    `${sevExact ? "OK " : "ERR"} ${d.padEnd(24)} dano ${r.tem_danos === exp.tem_danos ? "ok" : "ERRO"} | grav esp=${exp.gravidade_geral} IA=${r.gravidade_geral}` +
      ` (Δ${severityRank(r.gravidade_geral) - severityRank(exp.gravidade_geral)}) | peças ${hit}/${expParts.size} +${[...gotParts].filter((x) => !expParts.has(x)).length} extra`,
  );
}

const n = dirs.length;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "n/a");
console.log(`\nPrompt ${PROMPT_VERSION} — ${n} caso(s)\n`);
console.log(rows.join("\n"));
console.log(`\nDetecção de dano (sim/não): ${pct(dmgOk, n)}`);
console.log(`Gravidade geral exata:      ${pct(sevOk, n)}`);
console.log(`Peças — precisão: ${pct(tp, tp + fp)} | recall: ${pct(tp, tp + fn)}`);
console.log(`Tipo de avaria correto (peça+tipo): ${pct(typeOk, typeTotal)}`);
console.log(`Tokens totais: ${tokens}`);
