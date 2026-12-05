"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DAMAGE_TYPES, PARTS } from "@/lib/catalog";
import { Pill, SeverityBadge } from "./badges";

type Version = { id: string; instructions: string; model: string | null; note: string | null; created_at: string };
type Config = {
  persisted: boolean;
  migrationHint: string | null;
  settings: {
    instructions: string | null;
    model: string | null;
    review_confidence: number;
    auto_budget_max_severity: "leve" | "moderada" | "grave";
    use_corrections: boolean;
    corrections_limit: number;
  };
  defaultInstructions: string;
  versions: Version[];
  stats: { confirmada: number; corrigida: number };
  corrections: string[];
  models: { id: string; label: string }[];
};
type TestResult = {
  result: {
    tem_danos: boolean;
    resumo: string;
    gravidade_geral: string;
    confianca_geral: number;
    possivel_risco_seguranca: boolean;
    qualidade_fotos: { adequada: boolean; problemas: string[] };
    avarias: { peca: string; tipo: string; gravidade: string; profundidade: string; extensao: string; descricao: string; confianca: number; acao_reparo: string; foto_indice: number }[];
    partes_nao_visiveis: string[];
  };
  usage: { input: number; output: number };
  latencyMs: number;
  model: string;
};

const partName = (c: string) => PARTS.find((p) => p.code === c)?.name ?? c;
const typeName = (c: string) => DAMAGE_TYPES.find((t) => t.code === c)?.name ?? c;
const box = "rounded-xl border border-[var(--line)] bg-[var(--card)] p-4";
const field = "w-full rounded-lg border border-[var(--line)] bg-transparent px-3 py-2 text-sm";

export default function TrainingPanel() {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [model, setModel] = useState("");
  const [conf, setConf] = useState(0.7);
  const [maxSev, setMaxSev] = useState<"leve" | "moderada" | "grave">("moderada");
  const [useCorr, setUseCorr] = useState(false);
  const [corrLimit, setCorrLimit] = useState(10);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/ai-config", { cache: "no-store" });
    const j = await res.json();
    if (!res.ok) return setError(j.error ?? "Erro ao carregar");
    setCfg(j);
    setText(j.settings.instructions ?? j.defaultInstructions);
    setModel(j.settings.model ?? "");
    setConf(j.settings.review_confidence);
    setMaxSev(j.settings.auto_budget_max_severity);
    setUseCorr(j.settings.use_corrections);
    setCorrLimit(j.settings.corrections_limit);
  }, []);

  useEffect(() => {
    load().catch((e) => setError(String(e)));
  }, [load]);

  async function save() {
    setSaving(true);
    setMsg(null);
    setError(null);
    const res = await fetch("/api/ai-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instructions: text,
        model: model || null,
        review_confidence: conf,
        auto_budget_max_severity: maxSev,
        use_corrections: useCorr,
        corrections_limit: corrLimit,
        note,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(j.error ?? "Erro ao salvar");
    setNote("");
    setMsg("Salvo. As próximas análises já usam estas instruções.");
    load();
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    setTestError(null);
    const fd = new FormData();
    fd.set("instructions", text);
    fd.set("model", model);
    files.forEach((f) => fd.append("photos", f));
    const res = await fetch("/api/ai-config/test", { method: "POST", body: fd });
    const j = await res.json().catch(() => ({}));
    setTesting(false);
    if (!res.ok) return setTestError(j.error ?? "Erro no teste");
    setTest(j);
  }

  const total = (cfg?.stats.confirmada ?? 0) + (cfg?.stats.corrigida ?? 0);
  const acerto = total ? Math.round(((cfg?.stats.confirmada ?? 0) / total) * 100) : null;

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold">Treinamento da IA</h1>
          <p className="text-xs text-[var(--muted)]">
            Defina aqui como a IA deve analisar as vistorias. Ao salvar, vale para as próximas análises, sem programar nem fazer deploy.
          </p>
        </div>
        <Link href="/" className="rounded-lg border border-[var(--line)] px-3 py-2 text-sm">
          ← Voltar ao kanban
        </Link>
      </header>

      {cfg && !cfg.persisted && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700">
          A configuração ainda não pode ser salva: falta criar as tabelas. {cfg.migrationHint}
        </div>
      )}
      {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">{error}</div>}

      {cfg && (
        <>
          <section className={box}>
            <h2 className="mb-1 text-sm font-semibold">Quanto a IA está acertando</h2>
            {total === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                Ainda não há vistorias validadas por humanos. Abra um card, confira a análise e clique em &quot;Validar análise&quot;.
              </p>
            ) : (
              <p className="text-sm">
                <b>{acerto}%</b> das análises foram confirmadas sem alteração ({cfg.stats.confirmada} confirmadas, {cfg.stats.corrigida} corrigidas pelo perito).
              </p>
            )}
          </section>

          <section className={`${box} space-y-2`}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Instruções da IA (o &quot;treinamento&quot;)</h2>
              <button type="button" onClick={() => setText(cfg.defaultInstructions)} className="text-xs text-blue-600">
                Restaurar padrão
              </button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              Escreva em português, como se explicasse para um vistoriador novo: o que olhar, como classificar arranhão superficial/médio/profundo, quando pedir
              revisão. Mantenha <code>{"{{PARTES}}"}</code> e <code>{"{{TIPOS_DE_AVARIA}}"}</code>: o sistema troca esses marcadores pela lista de peças e tipos de avaria.
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={22}
              spellCheck={false}
              className={`${field} font-mono text-[12.5px] leading-relaxed`}
            />
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="O que você mudou? (opcional, aparece no histórico)" className={field} />
              <button onClick={save} disabled={saving || !cfg.persisted} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "Salvando…" : "Salvar instruções"}
              </button>
            </div>
            {msg && <p className="text-sm text-emerald-600">{msg}</p>}
          </section>

          <section className={`${box} grid gap-4 sm:grid-cols-2`}>
            <label className="text-xs sm:col-span-2">
              Modelo de IA
              <select value={model} onChange={(e) => setModel(e.target.value)} className={field}>
                <option value="">Padrão do servidor (variável ANTHROPIC_MODEL)</option>
                {cfg.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="rounded-lg bg-black/5 p-3 text-xs sm:col-span-2">
              <b>Regra do fluxo:</b> se a IA detectar <b>alguma avaria</b>, o card vai para <b>Revisão humana</b> para um perito validar. Se{" "}
              <b>não detectar nenhuma</b>, o card é <b>aprovado automaticamente</b> e vai para <b>Finalizado</b>, já com a descrição completa.
            </p>
            <label className="flex items-start gap-2 text-xs sm:col-span-2">
              <input type="checkbox" checked={useCorr} onChange={(e) => setUseCorr(e.target.checked)} className="mt-0.5" />
              <span>
                <b>Aprender com as correções dos peritos.</b> Quando um humano corrige uma análise, a correção vira uma lição que é anexada às instruções nas
                próximas análises (últimas{" "}
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={corrLimit}
                  onChange={(e) => setCorrLimit(Number(e.target.value) || 10)}
                  className="mx-1 w-14 rounded border border-[var(--line)] bg-transparent px-1"
                />
                vistorias corrigidas).
              </span>
            </label>
            {useCorr && (
              <div className="rounded-lg bg-black/5 p-3 text-xs sm:col-span-2">
                <p className="mb-1 font-semibold">Lições que seriam usadas agora ({cfg.corrections.length}):</p>
                {cfg.corrections.length === 0 ? (
                  <p className="text-[var(--muted)]">Nenhuma correção ainda.</p>
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {cfg.corrections.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="sm:col-span-2">
              <button onClick={save} disabled={saving || !cfg.persisted} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                Salvar configurações
              </button>
            </div>
          </section>

          <section className={`${box} space-y-3`}>
            <h2 className="text-sm font-semibold">Testar antes de salvar</h2>
            <p className="text-xs text-[var(--muted)]">
              Envie fotos e veja o que a IA responderia com as instruções acima (mesmo sem salvar). Nada é gravado nem aparece no kanban.
            </p>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 6))}
              className={`${field} file:mr-3 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1 file:text-white`}
            />
            <button onClick={runTest} disabled={testing || files.length === 0} className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600 disabled:opacity-50">
              {testing ? "A IA está analisando…" : `Testar com ${files.length || "0"} foto(s)`}
            </button>
            {testError && <p className="text-sm text-red-600">{testError}</p>}

            {test && (
              <div className="space-y-2 rounded-lg border border-[var(--line)] p-3 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={test.result.tem_danos ? "red" : "slate"}>{test.result.tem_danos ? "Tem danos: SIM" : "Tem danos: NÃO"}</Pill>
                  <SeverityBadge value={test.result.gravidade_geral} />
                  <Pill>Confiança {Math.round(test.result.confianca_geral * 100)}%</Pill>
                  {test.result.possivel_risco_seguranca && <Pill tone="red">Risco de segurança</Pill>}
                  <span className="ml-auto text-xs text-[var(--muted)]">
                    {test.model} · {(test.latencyMs / 1000).toFixed(1)}s · {test.usage.input + test.usage.output} tokens
                  </span>
                </div>
                <p>{test.result.resumo}</p>
                {!test.result.qualidade_fotos.adequada && (
                  <p className="text-amber-600">Fotos inadequadas: {test.result.qualidade_fotos.problemas.join("; ")}</p>
                )}
                {test.result.avarias.length > 0 && (
                  <ul className="space-y-1.5">
                    {test.result.avarias.map((a, i) => (
                      <li key={i} className="rounded-lg border border-[var(--line)] p-2">
                        <div className="flex items-center justify-between gap-2">
                          <b>{partName(a.peca)}</b>
                          <SeverityBadge value={a.gravidade} />
                        </div>
                        <div className="text-xs text-[var(--muted)]">
                          {typeName(a.tipo)} · {a.profundidade} · extensão {a.extensao} · {Math.round(a.confianca * 100)}% · foto {a.foto_indice + 1}
                        </div>
                        <p>{a.descricao}</p>
                      </li>
                    ))}
                  </ul>
                )}
                {test.result.partes_nao_visiveis.length > 0 && (
                  <p className="text-xs text-[var(--muted)]">Não avaliadas por falta de foto: {test.result.partes_nao_visiveis.map(partName).join(", ")}</p>
                )}
              </div>
            )}
          </section>

          <section className={box}>
            <h2 className="mb-2 text-sm font-semibold">Histórico de versões</h2>
            {cfg.versions.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Nenhuma versão personalizada salva ainda.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {cfg.versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <div>
                      <div>{v.note || "Sem descrição"}</div>
                      <div className="text-xs text-[var(--muted)]">
                        {new Date(v.created_at).toLocaleString("pt-BR")}
                        {v.model && ` · ${v.model}`}
                      </div>
                    </div>
                    <button onClick={() => setText(v.instructions)} className="shrink-0 text-xs text-blue-600">
                      Carregar no editor
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
