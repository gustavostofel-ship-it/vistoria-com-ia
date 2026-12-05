# Fontes de dados e repositórios

Nada daqui foi baixado automaticamente. Revise a licença antes de usar.

## Dados de veículo (preenchimento automático)

| Fonte | Uso no sistema | Observação |
|---|---|---|
| **Tabela FIPE** via [parallelum.com.br/fipe](https://deividfortuna.github.io/fipe/) | Marcas e modelos no formulário (`/api/fipe`) | API pública gratuita, com limite de requisições. Cache de 24 h já aplicado. |
| `src/lib/catalog.ts` | Catálogo de peças (para-choque, capô, faróis, lanternas, retrovisores, portas, vidros, rodas...) e tipos de avaria | Fonte única. `npm run seed:sql` gera `supabase/seed.sql`. |
| IA (na própria vistoria) | Marca, modelo, cor e carroceria estimados pelas fotos, preenchidos quando o campo vem vazio | Sempre conferir; o prompt manda usar `null` se houver dúvida. |

## Datasets de avarias (para avaliar/rotular, não são necessários para rodar)

- **CarDD** — 4.000 imagens, 6 classes (dent, scratch, crack, glass shatter, lamp broken, tire flat). **Licença não comercial**; peça pelo [site oficial](https://cardd-ustc.github.io/). Use só para avaliação interna/pesquisa.
- [harpreetsahota/CarDD (Hugging Face)](https://huggingface.co/datasets/harpreetsahota/CarDD) — versão no HF; confira os termos.
- Repositórios de referência com YOLO (alternativa a LLM de visão, para localizar a avaria na imagem):
  - [CaptiveON/CarDamageClaimAutomation](https://github.com/CaptiveON/CarDamageClaimAutomation) — detecção/segmentação e nomes de painéis.
  - [JShi12/vehicle-damage-detection](https://github.com/JShi12/vehicle-damage-detection) — pipeline MLOps com YOLO11 + FastAPI.

Para uso **comercial**, monte seu próprio conjunto com fotos reais de vistorias da operação (com consentimento e conforme a LGPD). É o melhor ativo para o `eval/`.

## Skills encontradas (skills.sh) — não instaladas

Instalar skill de terceiros baixa e executa conteúdo externo; revise antes.

| Skill | Instalações | Para quê |
|---|---|---|
| `sickn33/agentic-awesome-skills@nextjs-supabase-auth` | 6,6K | Auth Next.js + Supabase (próximo passo do MVP) |
| `mindrally/skills@nextjs-typescript-tailwindcss-supabase` | 1,4K | Convenções da stack |
| `alirezarezvani/claude-skills@senior-computer-vision` | 1,3K | Visão computacional / avaliação de modelos |
| `thelobbi/claude@vision-multimodal` | 530 | Prompts de visão multimodal |

Não existe skill pronta de vistoria veicular (as buscas "vehicle damage" só trouxeram resultados de jogos/finanças). O prompt e a rubrica de `prompts/` são o equivalente.
