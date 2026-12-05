# Vistoria IA

Kanban de vistoria veicular por fotos. O usuário envia as fotos, a IA (Claude com visão) identifica **peça, tipo de avaria, profundidade (arranhão superficial / médio / profundo), extensão e gravidade**, sugere o reparo e move o card para a fase certa. Casos duvidosos ou graves vão para **revisão humana**, onde dá para **Aprovar** ou **Negar**.

## Stack

Next.js 16 (App Router, TypeScript) · Tailwind 4 · dnd-kit · Supabase (Postgres + Storage) · Claude via `@anthropic-ai/sdk` com *tool use* validado por Zod · sharp · Tabela FIPE.

## Fluxo

```
Nova vistoria (fotos + placa + marca/modelo opcionais)
  → sharp normaliza (rotação EXIF, 1600px, JPEG) → Supabase Storage
  → after(): IA analisa todas as fotos de uma vez
  → laudo validado (Zod) → avarias gravadas por peça
  → decidePhase() (src/lib/routing.ts):
       com avaria detectada → Revisão humana (perito valida; depois Orçamento)
       sem nenhuma avaria   → aprovada automaticamente → Finalizado (com descrição completa)
```

Antifraude: o cliente pode informar a gravidade que declara; a IA **não vê** essa informação, e o card ganha o selo "Divergência" se forem diferentes.

## Rodando

1. **Supabase**: crie um projeto, abra o SQL Editor e rode, nesta ordem, `supabase/migrations/001_init.sql` e `supabase/seed.sql` (fases, 48 peças, 14 tipos de avaria).
2. `copy .env.example .env.local` e preencha `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. A service role é só de servidor; não a exponha no front.
3. ```powershell
   npm install
   npm run dev
   ```
4. Abra http://localhost:3000, clique em **Nova vistoria** e envie fotos.

## Onde mexer

| Quero... | Arquivo |
|---|---|
| Melhorar a análise / rubrica de gravidade | `prompts/vistoria.system.md` |
| Adicionar peças ou tipos de avaria | `src/lib/catalog.ts` → `npm run seed:sql` → rodar `supabase/seed.sql` |
| Mudar regra de fase | `src/lib/routing.ts` (hoje: com avaria → Revisão humana; sem avaria → aprovada e Finalizado) |
| Mudar o formato do laudo | `src/lib/ai/schema.ts` (+ colunas em `inspection_damages`) |
| Medir se o prompt melhorou | `eval/README.md` → `npm run eval` |
| Fontes de dados / datasets | `docs/DATASETS.md` |

## Limitações conhecidas do MVP

- **Sem login**: qualquer um com acesso à URL vê e muda tudo. Antes de produção, adicione Supabase Auth, `org_id` por tabela e políticas RLS.
- Polling a cada 4 s em vez de Realtime.
- A IA vê só fotos: não substitui perícia presencial. Mantenha a revisão humana até o `eval` provar a taxa de acerto.
- Sem estimativa de custo de reparo (só ação sugerida). Para isso, crie uma tabela de preços por peça/ação da sua oficina.
- Não há detecção por *bounding box*; a avaria é localizada por peça e foto. Para marcar na imagem, o caminho é um modelo YOLO (ver `docs/DATASETS.md`).
- Fotos de veículos têm placas e, às vezes, pessoas: defina retenção e consentimento (LGPD).

## Treinamento da IA dentro da plataforma

Em **/treinamento** (botão "Treinamento da IA" no kanban) a equipe define, sem programar:

- as **instruções** da IA (o "contexto": o que olhar, como classificar arranhão superficial/médio/profundo, quando pedir revisão);
- o **modelo** (Haiku para testar barato, Sonnet/Opus para produção);
- os **limites** de roteamento (confiança mínima, gravidade máxima sem olho humano);
- **aprender com correções dos peritos** (opcional): cada correção vira uma lição anexada ao prompt;
- **testar** com fotos antes de salvar (nada é gravado) e ver o **histórico de versões**.

Para ativar, rode `supabase/migrations/002_training.sql` no SQL Editor do Supabase (uma vez).

Isso é *prompting*, não treino de pesos de modelo: o Claude não é retreinado, ele recebe suas instruções e exemplos a cada análise.

### Validação humana

No card, o bloco **Parecer da IA — validação humana** mostra: tem danos (sim/não), descrição, peças danificadas e cada avaria. O perito pode editar tudo e clicar em **Validar análise**.
O sistema guarda a análise original (`ai_raw`), marca o card como *confirmada* ou *corrigida* e calcula a taxa de acerto da IA na tela de treinamento.
