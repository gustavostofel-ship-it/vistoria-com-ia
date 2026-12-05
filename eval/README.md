# Avaliação do prompt de vistoria

Claude não é "treinado" aqui: a qualidade vem do **prompt** (`prompts/vistoria.system.md`) e da **medição** contra casos reais rotulados por um perito. Este diretório é o seu conjunto de teste.

## Como montar um caso

```
eval/cases/onix-arranhao-porta/
  case.json
  frente.jpg
  lateral.jpg
```

`case.json`:

```json
{
  "photos": ["frente.jpg", "lateral.jpg"],
  "expected": {
    "tem_danos": true,
    "gravidade_geral": "moderada",
    "avarias": [
      { "peca": "porta_dianteira_esquerda", "tipo": "arranhao_medio" }
    ]
  }
}
```

Os códigos de `peca` e `tipo` estão em `src/lib/catalog.ts`. Pastas começadas com `_` são ignoradas. As fotos não vão para o git (veja `.gitignore`).

## Rodando

```powershell
npm run eval
npm run eval -- onix-arranhao-porta
```

Métricas: acerto de "tem dano", gravidade exata, precisão/recall por peça, acerto de tipo de avaria e tokens gastos.

## Quantos casos?

- **30–50** para o MVP, com mistura: ~30% sem dano, ~40% danos leves (arranhões superficiais/médios), ~30% graves.
- Inclua casos difíceis: reflexo, sujeira, carro molhado, noite, foto torta, só um ângulo.
- Sempre que a IA errar em produção, **a foto vira um caso novo** (vistoria → baixar fotos → rotular).

## Ciclo de melhoria

1. Rode `npm run eval` e anote as métricas.
2. Leia os erros: a IA confunde arranhão médio com profundo? Troque/ajuste a rubrica no prompt.
3. Rode de novo. Só mantenha a mudança se a métrica subiu **sem** piorar outra.
4. Suba `PROMPT_VERSION` em `src/lib/ai/prompt.ts` (fica gravado em cada `ai_runs`).

## Onde achar fotos para rotular

Veja `docs/DATASETS.md`. Respeite as licenças: o CarDD, por exemplo, é só para pesquisa não comercial.
