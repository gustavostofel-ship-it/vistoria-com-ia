"use client";

import { useCallback, useEffect, useState } from "react";
import { PARTS } from "@/lib/catalog";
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

export default function InspectionDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<InspectionDetail | null>(null);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/inspections/${id}`, { cache: "no-store" });
    if (res.ok) setD(await res.json());
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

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
    await fetch(`/api/inspections/${id}/analyze`, { method: "POST" });
    await load();
    onChanged();
  }

  const busy = d && (d.status === "pending" || d.status === "analyzing");

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-xl overflow-y-auto bg-[var(--card)] p-5 shadow-xl">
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
                <img src={d.photos[photo]?.url} alt="" className="max-h-80 w-full rounded-lg object-contain bg-black/10" />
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

            {d.status === "done" && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SeverityBadge value={d.overall_severity} />
                  {d.confidence != null && <Pill>Confiança {Math.round(d.confidence * 100)}%</Pill>}
                  {d.safety_risk && <Pill tone="red">Risco de segurança</Pill>}
                  {d.needs_review && <Pill tone="amber">Precisa de revisão humana</Pill>}
                  {d.divergence && <Pill tone="amber">Declarado ({d.declared_severity}) ≠ IA ({d.overall_severity})</Pill>}
                </div>
                <p className="text-sm">{d.summary}</p>
                {d.route_reason && <p className="text-xs text-[var(--muted)]">Roteamento: {d.route_reason}</p>}

                <div>
                  <h3 className="mb-1 text-sm font-semibold">Avarias ({d.inspection_damages.length})</h3>
                  {d.inspection_damages.length === 0 ? (
                    <p className="text-sm text-[var(--muted)]">Nenhuma avaria detectada.</p>
                  ) : (
                    <ul className="space-y-2">
                      {d.inspection_damages.map((x) => (
                        <li key={x.id} onClick={() => setPhoto(x.photo_index)} className="cursor-pointer rounded-lg border border-[var(--line)] p-2.5 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{partName(x.part_code)}</span>
                            <SeverityBadge value={x.severity} />
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {x.damage_types?.name} · {DEPTH[x.depth ?? ""] ?? x.depth} · extensão {x.extent}
                            {x.confidence != null && ` · ${Math.round(x.confidence * 100)}%`}
                          </div>
                          <p className="mt-1">{x.description}</p>
                          <p className="mt-1 text-xs">
                            Ação sugerida: <b>{ACTION[x.repair_action ?? ""] ?? x.repair_action}</b> · foto {x.photo_index + 1}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {!!d.ai_raw?.partes_nao_visiveis?.length && (
                  <details className="text-xs text-[var(--muted)]">
                    <summary className="cursor-pointer">Peças não avaliadas por falta de foto ({d.ai_raw.partes_nao_visiveis.length})</summary>
                    <p className="mt-1">{d.ai_raw.partes_nao_visiveis.map(partName).join(", ")}</p>
                  </details>
                )}
              </>
            )}

            <div className="space-y-2 border-t border-[var(--line)] pt-3">
              {d.decision ? (
                <p className="text-sm">
                  Decisão: <b>{d.decision}</b>
                  {d.decision_note && ` — ${d.decision_note}`}
                </p>
              ) : (
                <>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Observação da decisão (opcional)"
                    className="w-full rounded-lg border border-[var(--line)] bg-transparent p-2 text-sm"
                    rows={2}
                  />
                  <div className="flex gap-2">
                    <button onClick={() => decide("aprovada")} className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white">
                      Aprovar
                    </button>
                    <button onClick={() => decide("negada")} className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white">
                      Negar
                    </button>
                  </div>
                </>
              )}
              <button onClick={reanalyze} disabled={!!busy} className="w-full rounded-lg border border-[var(--line)] py-2 text-sm disabled:opacity-50">
                Reanalisar com a IA
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
