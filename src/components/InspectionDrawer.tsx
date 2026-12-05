"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DAMAGE_TYPES, PARTS } from "@/lib/catalog";
import type { InspectionDetail } from "@/lib/types";
import { Pill, SeverityBadge } from "./badges";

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
const partName = (code: string) => PARTS.find((p) => p.code === code)?.name ?? code;
const sel = "rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-xs";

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

export default function InspectionDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<InspectionDetail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dirty = useRef(false);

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

  function edit(fn: (f: Form) => Form) {
    dirty.current = true;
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
    setMsg(j.status === "corrigida" ? "Validada com correções. A IA vai poder aprender com elas." : "Análise da IA confirmada.");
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

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-2xl overflow-y-auto bg-[var(--card)] p-5 shadow-xl">
        {!d ? (
          <p className="text-sm text-[var(--muted)]">Carregando…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold">{[d.brand, d.model].filter(Boolean).join(" ") || "Veículo"}</h2>
                <p className="text-xs text-[var(--muted)]">
                  <span className="font-mono">{d.plate ?? "sem placa"}</span>
                  {d.color && ` · ${d.color}`}
                  {d.body_type && ` · ${d.body_type}`}
                </p>
              </div>
              <button onClick={onClose} className="text-xl text-[var(--muted)]">×</button>
            </div>

            {d.photos.length > 0 && (
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.photos[photo]?.url} alt="" className="max-h-80 w-full rounded-lg bg-black/10 object-contain" />
                <div className="mt-2 flex gap-1.5 overflow-x-auto">
                  {d.photos.map((p, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={i}
                      src={p.url}
                      alt=""
                      onClick={() => setPhoto(i)}
                      className={`h-14 w-14 cursor-pointer rounded object-cover ${i === photo ? "ring-2 ring-blue-500" : "opacity-70"}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {busy && <p className="rounded-lg bg-blue-500/10 p-3 text-sm text-blue-600">A IA está analisando as fotos…</p>}
            {d.error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">Erro: {d.error}</p>}

            {d.status === "done" && form && (
              <section className="space-y-3 rounded-xl border border-[var(--line)] p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="mr-auto text-sm font-bold">Parecer da IA — validação humana</h3>
                  {d.validation_status === "confirmada" && <Pill tone="blue">✓ Validada (confirmada)</Pill>}
                  {d.validation_status === "corrigida" && <Pill tone="amber">✓ Validada (corrigida)</Pill>}
                  {!d.validation_status && d.has_damage === false && d.decision === "aprovada" && <Pill tone="blue">Aprovada automaticamente (sem avarias)</Pill>}
                  {!d.validation_status && d.has_damage !== false && <Pill tone="amber">Aguardando validação humana</Pill>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <SeverityBadge value={d.overall_severity} />
                  {d.confidence != null && <Pill>Confiança da IA {Math.round(d.confidence * 100)}%</Pill>}
                  {d.safety_risk && <Pill tone="red">Risco de segurança</Pill>}
                  {d.divergence && <Pill tone="amber">Declarado ({d.declared_severity}) ≠ IA ({d.overall_severity})</Pill>}
                </div>
                {d.route_reason && <p className="text-xs text-[var(--muted)]">Roteamento: {d.route_reason}</p>}

                <div>
                  <div className="mb-1 text-xs font-semibold">Tem danos?</div>
                  <div className="inline-flex overflow-hidden rounded-lg border border-[var(--line)] text-sm">
                    {[true, false].map((v) => (
                      <button
                        key={String(v)}
                        onClick={() => edit((f) => ({ ...f, tem_danos: v }))}
                        className={`px-5 py-1.5 font-semibold ${form.tem_danos === v ? (v ? "bg-red-600 text-white" : "bg-emerald-600 text-white") : ""}`}
                      >
                        {v ? "Sim" : "Não"}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block text-xs font-semibold">
                  Descrição
                  <textarea
                    value={form.resumo}
                    onChange={(e) => edit((f) => ({ ...f, resumo: e.target.value }))}
                    rows={3}
                    className="mt-1 w-full rounded-lg border border-[var(--line)] bg-transparent p-2 text-sm font-normal"
                  />
                </label>

                {form.tem_danos && (
                  <>
                    <div>
                      <div className="mb-1 text-xs font-semibold">Peças danificadas ({affected.length})</div>
                      <div className="flex flex-wrap gap-1">
                        {affected.length === 0 && <span className="text-xs text-[var(--muted)]">Nenhuma — adicione uma avaria abaixo.</span>}
                        {affected.map((c) => (
                          <Pill key={c} tone="red">
                            {partName(c)}
                          </Pill>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold">Avarias ({form.avarias.length})</div>
                      {form.avarias.map((a, i) => (
                        <div key={i} className="space-y-2 rounded-lg border border-[var(--line)] p-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select value={a.part_code} onChange={(e) => setDamage(i, { part_code: e.target.value })} className={`${sel} min-w-0 flex-1`}>
                              {PARTS.map((p) => (
                                <option key={p.code} value={p.code}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <select value={a.damage_type} onChange={(e) => setDamage(i, { damage_type: e.target.value })} className={`${sel} min-w-0 flex-1`}>
                              {DAMAGE_TYPES.map((t) => (
                                <option key={t.code} value={t.code}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                            <select value={a.severity} onChange={(e) => setDamage(i, { severity: e.target.value as EditDamage["severity"] })} className={sel}>
                              <option value="leve">Leve</option>
                              <option value="moderada">Moderada</option>
                              <option value="grave">Grave</option>
                            </select>
                            <button onClick={() => edit((f) => ({ ...f, avarias: f.avarias.filter((_, k) => k !== i) }))} className="text-sm text-red-600" title="Remover">
                              Remover
                            </button>
                          </div>
                          <textarea
                            value={a.description}
                            onChange={(e) => setDamage(i, { description: e.target.value })}
                            rows={2}
                            className="w-full rounded-lg border border-[var(--line)] bg-transparent p-2 text-sm"
                          />
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                            <span>{DEPTH[a.depth ?? ""] ?? a.depth}</span>
                            {a.extent && <span>· extensão {a.extent}</span>}
                            {a.confidence != null && <span>· IA {Math.round(a.confidence * 100)}%</span>}
                            {a.repair_action && <span>· sugerido: {ACTION[a.repair_action] ?? a.repair_action}</span>}
                            <button onClick={() => setPhoto(Math.min(a.photo_index, d.photos.length - 1))} className="text-blue-600">
                              ver foto {a.photo_index + 1}
                            </button>
                            {a.source === "humano" && <Pill tone="amber">editada por humano</Pill>}
                          </div>
                        </div>
                      ))}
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
                        className="rounded-lg border border-dashed border-[var(--line)] px-3 py-1.5 text-xs"
                      >
                        + Adicionar avaria que a IA não viu
                      </button>
                    </div>
                  </>
                )}

                {!!d.ai_raw?.partes_nao_visiveis?.length && (
                  <details className="text-xs text-[var(--muted)]">
                    <summary className="cursor-pointer">Peças não avaliadas por falta de foto ({d.ai_raw.partes_nao_visiveis.length})</summary>
                    <p className="mt-1">{d.ai_raw.partes_nao_visiveis.map(partName).join(", ")}</p>
                  </details>
                )}

                {!!d.correction_notes?.length && (
                  <div className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700">
                    <b>O que o perito corrigiu:</b>
                    <ul className="mt-1 list-disc pl-4">
                      {d.correction_notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <textarea
                  value={note}
                  onChange={(e) => {
                    dirty.current = true;
                    setNote(e.target.value);
                  }}
                  placeholder="Observação do validador (opcional)"
                  className="w-full rounded-lg border border-[var(--line)] bg-transparent p-2 text-sm"
                  rows={2}
                />
                {err && <p className="text-sm text-red-600">{err}</p>}
                {msg && <p className="text-sm text-emerald-600">{msg}</p>}
                <button onClick={validate} disabled={saving} className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {saving ? "Salvando…" : dirty.current ? "Salvar correções e validar análise" : "Validar análise (confirmar como está)"}
                </button>
              </section>
            )}

            <div className="space-y-2 border-t border-[var(--line)] pt-3">
              {d.decision ? (
                <p className="text-sm">
                  Decisão: <b>{d.decision}</b>
                  {d.decision_note && ` — ${d.decision_note}`}
                </p>
              ) : (
                d.status === "done" && (
                  <div className="flex gap-2">
                    <button onClick={() => decide("aprovada")} className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white">
                      Aprovar
                    </button>
                    <button onClick={() => decide("negada")} className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white">
                      Negar
                    </button>
                  </div>
                )
              )}
              <button onClick={reanalyze} disabled={busy} className="w-full rounded-lg border border-[var(--line)] py-2 text-sm disabled:opacity-50">
                Reanalisar com a IA
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
