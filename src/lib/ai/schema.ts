import { z } from "zod";
import { DAMAGE_CODES, PART_CODES } from "../catalog";

export const GRAVIDADES = ["leve", "moderada", "grave"] as const;
export const GRAVIDADES_GERAIS = ["nenhuma", "leve", "moderada", "grave"] as const;

export const Avaria = z.object({
  peca: z.enum(PART_CODES).describe("Código da peça afetada, exatamente como na lista de peças."),
  tipo: z.enum(DAMAGE_CODES).describe("Código do tipo de avaria, exatamente como na lista de tipos."),
  gravidade: z.enum(GRAVIDADES),
  profundidade: z
    .enum(["verniz", "tinta", "primer_ou_massa", "metal_exposto", "nao_aplicavel"])
    .describe("Até que camada o dano chega. Use nao_aplicavel para vidro, pneu, peça quebrada etc."),
  extensao: z
    .enum(["pontual", "pequena", "media", "grande"])
    .describe("pontual <2cm; pequena 2-10cm; media 10-30cm; grande >30cm ou a peça inteira."),
  descricao: z.string().describe("Descrição objetiva em português: onde na peça, aparência, tamanho aproximado."),
  foto_numero: z
    .number()
    .int()
    .min(1)
    .max(12)
    .describe("Número da foto (1 a 12), exatamente como rotulada ('Foto 3' = 3), onde a avaria está mais visível."),
  confianca: z.number().min(0).max(1),
  acao_reparo: z.enum([
    "nenhuma",
    "polimento",
    "retoque_pintura",
    "pintura_painel",
    "funilaria_e_pintura",
    "troca_peca",
    "avaliacao_presencial",
  ]),
});

export const Vistoria = z.object({
  qualidade_fotos: z.object({
    adequada: z.boolean().describe("false se as fotos impedem uma análise confiável (escuras, borradas, cortadas, sem o carro)."),
    problemas: z.array(z.string()).describe("Lista curta dos problemas. Vazia se adequada."),
  }),
  veiculo: z.object({
    marca: z.string().nullable(),
    modelo: z.string().nullable(),
    cor: z.string().nullable(),
    tipo_carroceria: z.enum(["hatch", "sedan", "suv", "picape", "van", "minivan", "utilitario", "coupe", "outro"]).nullable(),
    placa_visivel: z.string().nullable().describe("Somente se legível com certeza, senão null."),
  }),
  tem_danos: z.boolean(),
  resumo: z.string().describe("2-4 frases em português descrevendo o estado geral do veículo e os principais danos."),
  gravidade_geral: z.enum(GRAVIDADES_GERAIS),
  possivel_risco_seguranca: z
    .boolean()
    .describe("true se há dano que pode comprometer a segurança de conduzir (farol/lanterna/freio, pneu, para-brisa, estrutura)."),
  avarias: z.array(Avaria),
  partes_nao_visiveis: z
    .array(z.enum(PART_CODES))
    .describe("Peças que NÃO puderam ser avaliadas pelas fotos enviadas."),
  confianca_geral: z.number().min(0).max(1),
  requer_revisao_humana: z.boolean(),
  motivo_revisao: z.string().nullable(),
});

export type VistoriaResult = z.infer<typeof Vistoria>;
export type AvariaResult = z.infer<typeof Avaria>;

export function vistoriaJsonSchema() {
  const js = z.toJSONSchema(Vistoria) as Record<string, unknown>;
  delete js.$schema;
  return js;
}
