"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DAMAGE_TYPES, PARTS } from "@/lib/catalog";
import type { InspectionDetail } from "@/lib/types";
import { btn, btnDanger, btnPrimary, btnSuccess, card, input, label, Pill, SeverityBadge, Spinner } from "./badges";

const ACTION: Record<string, string> = {
  nenhuma: "Nenhuma",
  polimento: "Polimento",
  retoque_pintura: "Retoque de pintura",
  pintura_painel: "Pintura do painel",
  funilaria_e_pintura: "Funilaria e pintura",
  troca_peca: "Troca da peça",
  avaliacao_presencial: "Avaliação presencial",
};
const DEPTH: Record<string, string> = {
  verniz: "Só verniz",
  tinta: "Atinge a tinta",
  primer_ou_massa: "Atinge primer/massa",
  metal_exposto: "Metal exposto",
  nao_aplicavel: "—",
};
const PHASE_NAME: Record<string, string> = {
  triagem: "Triagem",
  analise: "Em análise (IA)",
  revisao: "Revisão humana",
  orcamento: "Orçamento",
  finalizado: "Finalizado",
};
const SEV_BORDER: Record<string, string> = { leve: "border-l-amber-400", moderada: "border-l-orange-500", grave: "border-l-red-500" };
const partName = (code: string) => PARTS.find((p) => p.code === code)?.name ?? code;
const sel =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

type EditDamage = {
  part_code: string;
  damage_type: string;
  severity: "leve" | "moderada" | "grave";
  depth: string | null;
  extent: string | null;
  description: string;
  photo_index: number;
  confidence: number | null;
  repair_action: string | null;
  source: "ia" | "humano";
};
type Form = { tem_danos: boolean; resumo: string; avarias: EditDamage[] };

const toForm = (d: InspectionDetail): Form => ({
  tem_danos: !!d.has_damage,
  resumo: d.summary ?? "",
  avarias: d.inspection_damages.map((x) => ({
    part_code: x.part_code,
    damage_type: x.damage_type,
    severity: x.severity as EditDamage["severity"],
    depth: x.depth,
    extent: x.extent,
    description: x.description ?? "",
    photo_index: x.photo_index,
    confidence: x.confidence,
    repair_action: x.repair_action,
    source: x.source ?? "ia",
  })),
});

function Section({ title, hint, children, right }: { title: string; hint?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className={`${card} p-4`}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function InspectionDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<InspectionDetail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dirty = useRef(false);
  const [, force] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/inspections/${id}`, { cache: "no-store" });
    if (!res.ok) return;
    const j: InspectionDetail = await res.json();
    setD(j);
    if (j.status === "done" && !dirty.current) {
      setForm(toForm(j));
      setNote(j.decision_note ?? "");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const busy = !!d && (d.status === "pending" || d.status === "analyzing");
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [busy, load]);

  const total = d?.photos.length ?? 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === "Escape") onClose();
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (e.key === "ArrowRight") setPhoto((p) => Math.min(p + 1, Math.max(total - 1, 0)));
      if (e.key === "ArrowLeft") setPhoto((p) => Math.max(p - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, total]);

  function edit(fn: (f: Form) => Form) {
    dirty.current = true;
    force((n) => n + 1);
    setMsg(null);
    setForm((f) => (f ? fn(f) : f));
  }
  const setDamage = (i: number, patch: Partial<EditDamage>) =>
    edit((f) => ({ ...f, avarias: f.avarias.map((a, k) => (k === i ? { ...a, ...patch, source: "humano" } : a)) }));

  async function validate() {
    if (!form) return;
    setSaving(true);
    setErr(null);
    const res = await fetch(`/api/inspections/${id}/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tem_danos: form.tem_danos,
        resumo: form.resumo,
        avarias: form.tem_danos ? form.avarias.map(({ source: _s, ...rest }) => (void _s, rest)) : [],
        note: note || null,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setErr(j.error ?? "Erro ao validar");
    dirty.current = false;
    setMsg(j.status === "corrigida" ? "Validada com correções. A IA poderá aprender com elas." : "Análise da IA confirmada.");
    await load();
    onChanged();
  }

  async function decide(decision: "aprovada" | "negada") {
    await fetch(`/api/inspections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, decision_note: note || null }),
    });
    await load();
    onChanged();
  }

  async function reanalyze() {
    dirty.current = false;
    await fetch(`/api/inspections/${id}/analyze`, { method: "POST" });
    await load();
    onChanged();
  }

  const affected = form ? [...new Set(form.avarias.map((a) => a.part_code))] : [];
  const photosWithDamage = new Set(form?.tem_danos ? form.avarias.map((a) => a.photo_index) : []);
  const autoApproved = d?.has_damage === false && d?.decision === "aprovada" && !d?.validation_status;
  const confPct = d?.confidence != null ? Math.round(d.confidence * 100) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Detalhes da vistoria"
        className="flex h-full w-full max-w-[1180px] flex-col bg-slate-50 shadow-2xl"
      >
        {/* Cabeçalho */}
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900">
                {d ? [d.brand, d.model].filter(Boolean).join(" ") || "Veículo em identificação" : "Carregando…"}
              </h2>
              {d?.plate && (
                <span className="rounded-md border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-slate-700">{d.plate}</span>
              )}
              {d && <Pill tone="blue">{PHASE_NAME[d.phase] ?? d.phase}</Pill>}
            </div>
            {d && (d.color || d.body_type) && (
              <p className="mt-1 text-sm text-slate-500">{[d.color, d.body_type].filter(Boolean).join(" · ")}</p>
            )}
          </div>
          <button onClick={onClose} aria-label="Fechar" className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </header>

        {!d ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-400">
            <Spinner /> Carregando…
          </div>
        ) : (
          <>
            <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
              {/* Coluna esquerda: galeria */}
              <div className="space-y-3 lg:overflow-y-auto lg:pr-1">
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                  {d.photos.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.photos[photo]?.url} alt={`Foto ${photo + 1}`} className="max-h-[56vh] min-h-64 w-full object-contain" />
                  ) : (
                    <div className="flex h-64 items-center justify-center text-sm text-slate-400">Sem fotos</div>
                  )}
                  {total > 0 && (
                    <>
                      <span className="absolute left-3 top-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
                        Foto {photo + 1} de {total}
                      </span>
                      {photo > 0 && (
                        <button onClick={() => setPhoto(photo - 1)} aria-label="Foto anterior" className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white">
                          <ChevronLeft className="h-5 w-5 text-slate-700" />
                        </button>
                      )}
                      {photo < total - 1 && (
                        <button onClick={() => setPhoto(photo + 1)} aria-label="Próxima foto" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white">
                          <ChevronRight className="h-5 w-5 text-slate-700" />
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {d.photos.map((p, i) => (
                    <button
                      key={i}
                      onClick={() => setPhoto(i)}
                      aria-label={`Foto ${i + 1}`}
                      className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                        i === photo ? "border-blue-600" : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="" className="h-full w-full object-cover" />
                      <span className="absolute bottom-0.5 left-0.5 flex h-5 min-w-5 items-center justify-center rounded bg-blue-600 px-1 text-[11px] font-bold text-white">{i + 1}</span>
                      {photosWithDamage.has(i) && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" title="Avaria nesta foto" />}
                    </button>
                  ))}
                </div>
                {photosWithDamage.size > 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <i className="h-2 w-2 rounded-full bg-red-500" /> Fotos com avaria marcada
                  </p>
                )}
              </div>

              {/* Coluna direita: parecer */}
              <div className="space-y-4 lg:overflow-y-auto lg:pr-1">
                {busy && (
                  <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-700">
                    <Spinner /> A IA está analisando as fotos…
                  </div>
                )}
                {d.error && (
                  <div className="flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <XCircle className="h-5 w-5 shrink-0" /> Erro na análise: {d.error}
                  </div>
                )}

                {d.status === "done" && form && (
                  <>
                    {autoApproved && (
                      <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <div>
                          <p className="font-semibold">Aprovada automaticamente</p>
                          <p className="text-emerald-700">A IA não encontrou nenhuma avaria. A vistoria foi finalizada com a descrição abaixo.</p>
                        </div>
                      </div>
                    )}
                    {d.validation_status && (
                      <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                        <ShieldCheck className="h-5 w-5 shrink-0" />
                        <p className="font-semibold">{d.validation_status === "confirmada" ? "Análise validada: confirmada sem alterações" : "Análise validada com correções do perito"}</p>
                      </div>
                    )}

                    <Section title="Resultado da análise" hint="Confira e corrija o que a IA concluiu.">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <span className={label}>Tem avarias?</span>
                          <div className="mt-1.5 inline-flex overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
                            {[true, false].map((v) => (
                              <button
                                key={String(v)}
                                onClick={() => edit((f) => ({ ...f, tem_danos: v }))}
                                className={`px-6 py-2 text-sm font-semibold transition-colors ${
                                  form.tem_danos === v ? (v ? "bg-red-600 text-white" : "bg-emerald-600 text-white") : "text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                {v ? "Sim" : "Não"}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className={label}>Confiança da IA</span>
                          <div className="mt-2.5 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                              <i
                                className={`block h-full rounded-full ${confPct != null && confPct >= 70 ? "bg-emerald-500" : confPct != null && confPct >= 50 ? "bg-amber-500" : "bg-red-500"}`}
                                style={{ width: `${confPct ?? 0}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold tabular-nums text-slate-700">{confPct != null ? `${confPct}%` : "—"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <SeverityBadge value={d.overall_severity} />
                        {d.safety_risk && <Pill tone="red">Risco de segurança</Pill>}
                        {d.divergence && <Pill tone="amber">Declarado ({d.declared_severity}) ≠ IA ({d.overall_severity})</Pill>}
                      </div>

                      <label className={`${label} mt-4`}>
                        Descrição completa
                        <textarea
                          value={form.resumo}
                          onChange={(e) => edit((f) => ({ ...f, resumo: e.target.value }))}
                          rows={5}
                          className={`${input} mt-1.5 font-normal leading-relaxed`}
                        />
                      </label>
                      {d.route_reason && <p className="mt-2 text-xs text-slate-400">Encaminhamento: {d.route_reason}</p>}
                    </Section>

                    {form.tem_danos && (
                      <>
                        <Section title={`Peças danificadas (${affected.length})`}>
                          <div className="flex flex-wrap gap-1.5">
                            {affected.length === 0 && <span className="text-sm text-slate-400">Nenhuma. Adicione uma avaria abaixo.</span>}
                            {affected.map((c) => (
                              <Pill key={c} tone="red">
                                {partName(c)}
                              </Pill>
                            ))}
                          </div>
                        </Section>

                        <Section
                          title={`Avarias (${form.avarias.length})`}
                          hint="Edite peça, tipo e gravidade, remova falsos positivos ou adicione o que faltou."
                          right={
                            <button
                              onClick={() =>
                                edit((f) => ({
                                  ...f,
                                  avarias: [
                                    ...f.avarias,
                                    {
                                      part_code: "para_choque_dianteiro",
                                      damage_type: "arranhao_superficial",
                                      severity: "leve",
                                      depth: null,
                                      extent: null,
                                      description: "",
                                      photo_index: photo,
                                      confidence: null,
                                      repair_action: null,
                                      source: "humano",
                                    },
                                  ],
                                }))
                              }
                              className={`${btn} !px-3 !py-1.5 text-xs`}
                            >
                              <Plus className="h-3.5 w-3.5" /> Adicionar
                            </button>
                          }
                        >
                          <div className="space-y-3">
                            {form.avarias.map((a, i) => (
                              <div key={i} className={`rounded-lg border border-slate-200 border-l-4 bg-white p-3 ${SEV_BORDER[a.severity]}`}>
                                <div className="mb-2 flex items-center gap-2">
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{i + 1}</span>
                                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1.3fr_1.2fr_0.8fr]">
                                    <select value={a.part_code} onChange={(e) => setDamage(i, { part_code: e.target.value })} className={sel} aria-label="Peça">
                                      {PARTS.map((p) => (
                                        <option key={p.code} value={p.code}>
                                          {p.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select value={a.damage_type} onChange={(e) => setDamage(i, { damage_type: e.target.value })} className={sel} aria-label="Tipo de avaria">
                                      {DAMAGE_TYPES.map((t) => (
                                        <option key={t.code} value={t.code}>
                                          {t.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select value={a.severity} onChange={(e) => setDamage(i, { severity: e.target.value as EditDamage["severity"] })} className={sel} aria-label="Gravidade">
                                      <option value="leve">Leve</option>
                                      <option value="moderada">Moderada</option>
                                      <option value="grave">Grave</option>
                                    </select>
                                  </div>
                                  <button
                                    onClick={() => edit((f) => ({ ...f, avarias: f.avarias.filter((_, k) => k !== i) }))}
                                    aria-label="Remover avaria"
                                    title="Remover avaria"
                                    className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                                <textarea
                                  value={a.description}
                                  onChange={(e) => setDamage(i, { description: e.target.value })}
                                  rows={2}
                                  className={`${input} leading-relaxed`}
                                  aria-label="Descrição da avaria"
                                />
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                  {a.depth && <span>{DEPTH[a.depth] ?? a.depth}</span>}
                                  {a.extent && <span>Extensão {a.extent}</span>}
                                  {a.confidence != null && <span>IA {Math.round(a.confidence * 100)}%</span>}
                                  {a.repair_action && <span>Sugestão: {ACTION[a.repair_action] ?? a.repair_action}</span>}
                                  <button onClick={() => setPhoto(Math.min(a.photo_index, Math.max(total - 1, 0)))} className="font-semibold text-blue-600 hover:underline">
                                    Ver foto {a.photo_index + 1}
                                  </button>
                                  {a.source === "humano" && <Pill tone="amber">Editada por humano</Pill>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </Section>
                      </>
                    )}

                    {!!d.ai_raw?.partes_nao_visiveis?.length && (
                      <details className={`${card} px-4 py-3 text-sm`}>
                        <summary className="cursor-pointer font-medium text-slate-700">
                          Peças não avaliadas por falta de foto ({d.ai_raw.partes_nao_visiveis.length})
                        </summary>
                        <p className="mt-2 text-xs leading-relaxed text-slate-500">{d.ai_raw.partes_nao_visiveis.map(partName).join(" · ")}</p>
                      </details>
                    )}

                    {!!d.correction_notes?.length && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <p className="flex items-center gap-2 font-semibold">
                          <AlertTriangle className="h-4 w-4" /> O que o perito corrigiu
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                          {d.correction_notes.map((n, i) => (
                            <li key={i}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <Section title="Observação do validador">
                      <textarea
                        value={note}
                        onChange={(e) => {
                          dirty.current = true;
                          force((n) => n + 1);
                          setNote(e.target.value);
                        }}
                        placeholder="Opcional"
                        rows={2}
                        className={input}
                      />
                    </Section>

                    <Section title="Decisão" hint={d.decision ? undefined : "Depois de validar a análise, aprove ou negue a vistoria."}>
                      {d.decision ? (
                        <div className="flex items-center gap-3">
                          <Pill tone={d.decision === "aprovada" ? "green" : "red"}>{d.decision === "aprovada" ? "Aprovada" : "Negada"}</Pill>
                          {d.decision_note && <span className="text-sm text-slate-600">{d.decision_note}</span>}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <button onClick={() => decide("aprovada")} className={btnSuccess}>
                            <Check className="h-4 w-4" /> Aprovar
                          </button>
                          <button onClick={() => decide("negada")} className={btnDanger}>
                            <X className="h-4 w-4" /> Negar
                          </button>
                        </div>
                      )}
                    </Section>
                  </>
                )}
              </div>
            </div>

            {/* Rodapé fixo de ações */}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-3.5">
              <button onClick={reanalyze} disabled={busy} className={btn}>
                <RefreshCw className="h-4 w-4" /> Reanalisar com a IA
              </button>
              <div className="flex items-center gap-3">
                {err && <span className="text-sm text-red-600">{err}</span>}
                {msg && <span className="text-sm text-emerald-600">{msg}</span>}
                {d.status === "done" && form && (
                  <button onClick={validate} disabled={saving} className={btnPrimary}>
                    {saving ? (
                      <>
                        <Spinner /> Salvando…
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" /> {dirty.current ? "Salvar correções e validar" : "Validar análise"}
                      </>
                    )}
                  </button>
                )}
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
