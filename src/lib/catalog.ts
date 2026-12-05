// Fonte única de verdade do catálogo de veículo e da taxonomia de avarias.
// Usado pelo prompt da IA, pelo schema (enum) e pelo seed SQL.

export type Zone =
  | "frente"
  | "traseira"
  | "lateral_esquerda"
  | "lateral_direita"
  | "teto"
  | "vidros"
  | "rodas"
  | "outros";

export type Part = { code: string; name: string; zone: Zone; group: string };

const p = (code: string, name: string, zone: Zone, group: string): Part => ({ code, name, zone, group });

function lateral(side: "esquerda" | "direita"): Part[] {
  const m = side === "esquerda" ? "esquerdo" : "direito";
  const zone: Zone = side === "esquerda" ? "lateral_esquerda" : "lateral_direita";
  return [
    p(`porta_dianteira_${side}`, `Porta dianteira ${side}`, zone, "Portas"),
    p(`porta_traseira_${side}`, `Porta traseira ${side}`, zone, "Portas"),
    p(`paralama_dianteiro_${m}`, `Paralama dianteiro ${m}`, zone, "Paralamas e laterais"),
    p(`lateral_traseira_${m}`, `Lateral traseira ${m} (coluna/paralama traseiro)`, zone, "Paralamas e laterais"),
    p(`soleira_${side}`, `Soleira ${side}`, zone, "Estrutura"),
    p(`retrovisor_${m}`, `Retrovisor ${m}`, zone, "Retrovisores"),
    p(`macaneta_dianteira_${side}`, `Maçaneta dianteira ${side}`, zone, "Maçanetas"),
    p(`macaneta_traseira_${side}`, `Maçaneta traseira ${side}`, zone, "Maçanetas"),
    p(`vidro_porta_dianteira_${side}`, `Vidro da porta dianteira ${side}`, "vidros", "Vidros"),
    p(`vidro_porta_traseira_${side}`, `Vidro da porta traseira ${side}`, "vidros", "Vidros"),
    p(`farol_${m}`, `Farol ${m}`, "frente", "Iluminação"),
    p(`farol_milha_${m}`, `Farol de milha ${m}`, "frente", "Iluminação"),
    p(`lanterna_${side}`, `Lanterna traseira ${side}`, "traseira", "Iluminação"),
  ];
}

function rodas(): Part[] {
  const out: Part[] = [];
  for (const eixo of ["dianteira", "traseira"] as const) {
    for (const side of ["esquerda", "direita"] as const) {
      out.push(p(`roda_${eixo}_${side}`, `Roda ${eixo} ${side}`, "rodas", "Rodas e pneus"));
      out.push(p(`pneu_${eixo}_${side}`, `Pneu ${eixo} ${side}`, "rodas", "Rodas e pneus"));
    }
  }
  return out;
}

export const PARTS: Part[] = [
  p("para_choque_dianteiro", "Para-choque dianteiro", "frente", "Frente"),
  p("grade_dianteira", "Grade dianteira", "frente", "Frente"),
  p("capo", "Capô", "frente", "Frente"),
  p("emblema_dianteiro", "Emblema dianteiro", "frente", "Frente"),
  p("para_choque_traseiro", "Para-choque traseiro", "traseira", "Traseira"),
  p("tampa_traseira", "Tampa traseira / porta-malas", "traseira", "Traseira"),
  p("spoiler", "Spoiler / aerofólio", "traseira", "Traseira"),
  p("terceira_luz_freio", "Terceira luz de freio", "traseira", "Iluminação"),
  p("teto", "Teto", "teto", "Teto"),
  p("teto_solar", "Teto solar", "teto", "Teto"),
  p("antena", "Antena", "teto", "Teto"),
  p("parabrisa", "Para-brisa", "vidros", "Vidros"),
  p("vidro_traseiro", "Vidro traseiro", "vidros", "Vidros"),
  ...lateral("esquerda"),
  ...lateral("direita"),
  ...rodas(),
  p("outra_parte", "Outra parte (descrever)", "outros", "Outros"),
];

export const PART_CODES = PARTS.map((x) => x.code) as [string, ...string[]];

export type DamageType = { code: string; name: string; description: string; default_action: string };

export const DAMAGE_TYPES: DamageType[] = [
  {
    code: "arranhao_superficial",
    name: "Arranhão superficial",
    description:
      "Risco fino só no verniz: linha esbranquiçada/clara, sem mudar a cor da tinta, unha não prende. Costuma sair com polimento.",
    default_action: "polimento",
  },
  {
    code: "arranhao_medio",
    name: "Arranhão médio",
    description:
      "Atravessa o verniz e atinge a camada de tinta colorida; o risco aparece em tom diferente, unha prende levemente. Base/primer ainda não aparece.",
    default_action: "retoque_pintura",
  },
  {
    code: "arranhao_profundo",
    name: "Arranhão profundo",
    description:
      "Chega ao primer (cinza/branco/amarelado) ou ao metal exposto (prateado/ferrugem). Sulco visível, risco de oxidação. Exige repintura.",
    default_action: "pintura_painel",
  },
  {
    code: "amassado",
    name: "Amassado / batida",
    description: "Deformação da chapa ou plástico. Use extensão e gravidade para diferenciar pequeno de grande, com ou sem vinco.",
    default_action: "funilaria_e_pintura",
  },
  {
    code: "trinca",
    name: "Trinca / rachadura",
    description: "Fissura em plástico, farol, lanterna, para-choque ou pintura trincada.",
    default_action: "avaliacao_presencial",
  },
  {
    code: "quebrado",
    name: "Quebrado / destruído",
    description: "Peça partida, solta, com pedaços faltando ou destruída (farol, lanterna, retrovisor, para-choque).",
    default_action: "troca_peca",
  },
  {
    code: "ausente",
    name: "Peça ausente",
    description: "A peça deveria estar presente e não está (ex.: retrovisor, grade, emblema, calota).",
    default_action: "troca_peca",
  },
  {
    code: "vidro_trincado",
    name: "Vidro trincado",
    description: "Trinca ou impacto (estrela) no vidro, sem estilhaçar totalmente.",
    default_action: "troca_peca",
  },
  {
    code: "vidro_estilhacado",
    name: "Vidro estilhaçado",
    description: "Vidro quebrado em pedaços ou ausente.",
    default_action: "troca_peca",
  },
  {
    code: "pneu_danificado",
    name: "Pneu vazio / cortado / bolha",
    description: "Pneu murcho, cortado, com bolha lateral ou desgaste extremo visível.",
    default_action: "troca_peca",
  },
  {
    code: "roda_danificada",
    name: "Roda raspada / empenada",
    description: "Roda ou calota raspada, trincada ou empenada.",
    default_action: "avaliacao_presencial",
  },
  {
    code: "pintura_descascada",
    name: "Pintura descascada / desbotada",
    description: "Perda de verniz ou tinta sem risco linear: descascamento, bolhas, oxidação do verniz.",
    default_action: "pintura_painel",
  },
  {
    code: "ferrugem",
    name: "Ferrugem",
    description: "Oxidação visível na chapa, em bordas ou em riscos antigos.",
    default_action: "funilaria_e_pintura",
  },
  {
    code: "desalinhamento",
    name: "Desalinhamento / folga irregular",
    description: "Peças desalinhadas (capô, portas, para-choque) com frestas irregulares, indício de batida estrutural.",
    default_action: "avaliacao_presencial",
  },
];

export const DAMAGE_CODES = DAMAGE_TYPES.map((x) => x.code) as [string, ...string[]];

export const PHASES = [
  { slug: "triagem", name: "Triagem", position: 0, color: "#64748b" },
  { slug: "analise", name: "Em análise (IA)", position: 1, color: "#3b82f6" },
  { slug: "revisao", name: "Revisão humana", position: 2, color: "#f59e0b" },
  { slug: "orcamento", name: "Orçamento", position: 3, color: "#a855f7" },
  { slug: "finalizado", name: "Finalizado", position: 4, color: "#22c55e" },
] as const;

export type PhaseSlug = (typeof PHASES)[number]["slug"];
