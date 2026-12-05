"use client";

import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { AlertTriangle, Camera, CheckCircle2, ClipboardList, Images, Plus, Search, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { BoardData, InspectionCard, Phase } from "@/lib/types";
import { btnPrimary, input, Pill, SeverityBadge, Spinner } from "./badges";
import InspectionDrawer from "./InspectionDrawer";
import NewInspectionDialog from "./NewInspectionDialog";

const PHASE_DOT: Record<string, string> = {
  triagem: "bg-slate-400",
  analise: "bg-blue-500",
  revisao: "bg-amber-500",
  orcamento: "bg-indigo-500",
  finalizado: "bg-emerald-500",
};

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function Card({ item, onOpen }: { item: InspectionCard; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  const busy = item.status === "pending" || item.status === "analyzing";
  const autoApproved = item.has_damage === false && item.decision === "aprovada";
  const name = [item.brand, item.model].filter(Boolean).join(" ") || "Veículo em identificação";

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(item.id)}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }}
      className={`cursor-pointer touch-none overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition hover:border-blue-300 hover:shadow-md ${
        isDragging ? "z-50 rotate-1 opacity-80 shadow-xl" : ""
      }`}
    >
      <div className="relative aspect-[16/10] bg-slate-100">
        {item.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumb} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300">
            <Camera className="h-8 w-8" />
          </div>
        )}
        {item.photo_count > 0 && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            <Images className="h-3 w-3" /> {item.photo_count}
          </span>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-white/75 text-sm font-medium text-blue-700 backdrop-blur-[2px]">
            <Spinner /> Analisando…
          </div>
        )}
      </div>

      <div className="space-y-2.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-snug text-slate-900">{name}</p>
          <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
            {item.plate ?? "SEM PLACA"}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {item.status === "error" && <Pill tone="red">Erro na IA</Pill>}
          {autoApproved && <Pill tone="green">Aprovada automaticamente</Pill>}
          {item.status === "done" && item.has_damage && <SeverityBadge value={item.overall_severity} short />}
          {item.damage_count > 0 && <Pill tone="slate">{item.damage_count} avaria(s)</Pill>}
          {item.safety_risk && <Pill tone="red">Risco</Pill>}
          {item.divergence && <Pill tone="amber">Divergência</Pill>}
          {item.decision && !autoApproved && <Pill tone={item.decision === "aprovada" ? "blue" : "slate"}>{item.decision === "aprovada" ? "Aprovada" : "Negada"}</Pill>}
        </div>

        <p className="text-[11px] text-slate-400">{fmt(item.created_at)}</p>
      </div>
    </div>
  );
}

function Column({ phase, items, onOpen }: { phase: Phase; items: InspectionCard[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: phase.slug });
  return (
    <section
      ref={setNodeRef}
      className={`flex w-[300px] shrink-0 flex-col rounded-2xl border p-2.5 transition-colors ${
        isOver ? "border-blue-400 bg-blue-50" : "border-slate-200/80 bg-slate-100/60"
      }`}
    >
      <header className="mb-2.5 flex items-center gap-2 px-1.5 pt-1">
        <i className={`h-2.5 w-2.5 rounded-full ${PHASE_DOT[phase.slug] ?? "bg-slate-400"}`} />
        <h2 className="text-[13px] font-semibold text-slate-800">{phase.name}</h2>
        <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500 shadow-sm">{items.length}</span>
      </header>
      <div className="flex min-h-32 flex-1 flex-col gap-2.5">
        {items.map((it) => (
          <Card key={it.id} item={it} onOpen={onOpen} />
        ))}
        {items.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 py-8 text-xs text-slate-400">
            Nenhuma vistoria
          </div>
        )}
      </div>
    </section>
  );
}

function Kpi({ icon: Icon, label, value, tone }: { icon: typeof ClipboardList; label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-2xl font-semibold leading-none tracking-tight text-slate-900">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

export default function Board() {
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [q, setQ] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/board", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Erro ao carregar");
      setData(json);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000); // atualização simples; troque por Supabase Realtime se quiser
    return () => clearInterval(t);
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "");
    if (!data) return [];
    if (!term) return data.inspections;
    return data.inspections.filter((i) =>
      [i.plate, i.brand, i.model].filter(Boolean).join(" ").toLowerCase().replace(/[^a-z0-9 ]/g, "").includes(term),
    );
  }, [data, q]);

  const stats = useMemo(() => {
    const all = data?.inspections ?? [];
    return {
      total: all.length,
      revisao: all.filter((i) => i.phase === "revisao").length,
      avarias: all.filter((i) => i.has_damage).length,
      auto: all.filter((i) => i.has_damage === false && i.decision === "aprovada").length,
    };
  }, [data]);

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const to = e.over ? String(e.over.id) : null;
    if (!to || !data) return;
    const item = data.inspections.find((i) => i.id === id);
    if (!item || item.phase === to) return;
    setData({ ...data, inspections: data.inspections.map((i) => (i.id === id ? { ...i, phase: to } : i)) });
    await fetch(`/api/inspections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phase: to }),
    });
    load();
  }

  return (
    <main className="flex flex-1 flex-col">
      <div className="space-y-5 px-5 pb-4 pt-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Vistorias</h1>
            <p className="mt-0.5 text-sm text-slate-500">Envie as fotos do veículo. A IA analisa, descreve as avarias e encaminha para validação.</p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar placa ou modelo" className={`${input} w-56 pl-9`} />
            </div>
            <button onClick={() => setShowNew(true)} className={btnPrimary}>
              <Plus className="h-4 w-4" /> Nova vistoria
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi icon={ClipboardList} label="Vistorias" value={stats.total} tone="bg-blue-50 text-blue-600" />
          <Kpi icon={AlertTriangle} label="Aguardando revisão humana" value={stats.revisao} tone="bg-amber-50 text-amber-600" />
          <Kpi icon={ShieldAlert} label="Com avarias detectadas" value={stats.avarias} tone="bg-red-50 text-red-600" />
          <Kpi icon={CheckCircle2} label="Aprovadas automaticamente" value={stats.auto} tone="bg-emerald-50 text-emerald-600" />
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error} — confira as variáveis de ambiente e se as migrations foram rodadas no Supabase.
          </div>
        )}
      </div>

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex flex-1 items-stretch gap-4 overflow-x-auto px-5 pb-8 sm:px-8">
          {data?.phases.map((ph) => (
            <Column key={ph.slug} phase={ph} items={filtered.filter((i) => i.phase === ph.slug)} onOpen={setOpenId} />
          ))}
          {!data && !error && (
            <div className="flex w-full items-center justify-center gap-2 py-20 text-sm text-slate-400">
              <Spinner /> Carregando vistorias…
            </div>
          )}
        </div>
      </DndContext>

      {showNew && (
        <NewInspectionDialog
          onClose={() => setShowNew(false)}
          onCreated={() => {
            setShowNew(false);
            load();
          }}
        />
      )}
      {openId && <InspectionDrawer id={openId} onClose={() => setOpenId(null)} onChanged={load} />}
    </main>
  );
}
