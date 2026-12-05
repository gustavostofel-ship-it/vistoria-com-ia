"use client";

import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { BoardData, InspectionCard, Phase } from "@/lib/types";
import { Pill, SeverityBadge } from "./badges";
import InspectionDrawer from "./InspectionDrawer";
import NewInspectionDialog from "./NewInspectionDialog";

function Card({ item, onOpen }: { item: InspectionCard; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  const busy = item.status === "pending" || item.status === "analyzing";
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(item.id)}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, opacity: isDragging ? 0.6 : 1 }}
      className="cursor-grab touch-none rounded-lg border border-[var(--line)] bg-[var(--card)] p-2.5 shadow-sm"
    >
      {item.thumb && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.thumb} alt="" className="mb-2 h-28 w-full rounded-md object-cover" draggable={false} />
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">{[item.brand, item.model].filter(Boolean).join(" ") || "Veículo"}</div>
        <div className="font-mono text-xs text-[var(--muted)]">{item.plate ?? "sem placa"}</div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {busy && <Pill tone="blue">Analisando…</Pill>}
        {item.status === "error" && <Pill tone="red">Erro na IA</Pill>}
        {item.status === "done" && <SeverityBadge value={item.overall_severity} />}
        {item.damage_count > 0 && <Pill>{item.damage_count} avaria(s)</Pill>}
        {item.needs_review && <Pill tone="amber">Revisar</Pill>}
        {item.safety_risk && <Pill tone="red">Risco</Pill>}
        {item.divergence && <Pill tone="amber">Divergência</Pill>}
        {item.decision && <Pill tone={item.decision === "aprovada" ? "blue" : "slate"}>{item.decision}</Pill>}
      </div>
    </div>
  );
}

function Column({ phase, items, onOpen }: { phase: Phase; items: InspectionCard[]; onOpen: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: phase.slug });
  return (
    <div
      ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-xl border border-[var(--line)] p-2 ${isOver ? "bg-blue-500/10" : "bg-black/[0.03]"}`}
    >
      <div className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: phase.color }} />
        {phase.name}
        <span className="ml-auto text-xs text-[var(--muted)]">{items.length}</span>
      </div>
      <div className="flex min-h-24 flex-col gap-2">
        {items.map((it) => (
          <Card key={it.id} item={it} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

export default function Board() {
  const [data, setData] = useState<BoardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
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
    const t = setInterval(load, 4000); // polling simples; troque por Supabase Realtime se quiser
    return () => clearInterval(t);
  }, [load]);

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
    <main className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
        <div>
          <h1 className="text-lg font-bold">Vistoria IA</h1>
          <p className="text-xs text-[var(--muted)]">Envie as fotos do veículo: a IA identifica avarias, gravidade e move o card.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/treinamento" className="rounded-lg border border-[var(--line)] px-4 py-2 text-sm font-semibold hover:bg-black/5">
            Treinamento da IA
          </Link>
          <button onClick={() => setShowNew(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
            + Nova vistoria
          </button>
        </div>
      </header>

      {error && (
        <div className="m-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">
          {error} — confira o <code>.env.local</code> e se rodou a migration no Supabase.
        </div>
      )}

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="flex flex-1 gap-3 overflow-x-auto p-4">
          {data?.phases.map((ph) => (
            <Column key={ph.slug} phase={ph} items={data.inspections.filter((i) => i.phase === ph.slug)} onOpen={setOpenId} />
          ))}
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
