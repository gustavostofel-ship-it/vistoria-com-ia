import { NextResponse } from "next/server";
import { z } from "zod";
import { DAMAGE_CODES, PART_CODES } from "@/lib/catalog";
import { db } from "@/lib/supabase";
import { diffAgainstAi, overallSeverity } from "@/lib/validation";
import type { VistoriaResult } from "@/lib/ai/schema";

const Damage = z.object({
  part_code: z.enum(PART_CODES),
  damage_type: z.enum(DAMAGE_CODES),
  severity: z.enum(["leve", "moderada", "grave"]),
  depth: z.string().nullable().optional(),
  extent: z.string().nullable().optional(),
  description: z.string().max(1000).nullable().optional(),
  photo_index: z.number().int().min(0),
  confidence: z.number().min(0).max(1).nullable().optional(),
  repair_action: z.string().nullable().optional(),
});

const Body = z.object({
  tem_danos: z.boolean(),
  resumo: z.string().max(3000),
  avarias: z.array(Damage).max(60),
  note: z.string().max(1000).nullable().optional(),
});

/** Perito valida (ou corrige) a análise da IA. Guarda o original em ai_raw e as correções como lições. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const b = parsed.data;
  const damages = b.tem_danos ? b.avarias : [];
  if (b.tem_danos && damages.length === 0)
    return NextResponse.json({ error: "Marcou que há danos, mas nenhuma avaria foi listada." }, { status: 400 });

  const s = db();
  const { data: insp, error } = await s.from("inspections").select("phase, ai_raw").eq("id", id).single();
  if (error || !insp) return NextResponse.json({ error: "Vistoria não encontrada." }, { status: 404 });

  const ai = (insp.ai_raw as VistoriaResult | null) ?? null;
  const notes = diffAgainstAi(ai, b.tem_danos, damages);
  const status = notes.length ? "corrigida" : "confirmada";

  // Marca como "humano" o que não existia igual na análise da IA.
  const aiKeys = new Set((ai?.avarias ?? []).map((a) => `${a.peca}|${a.tipo}|${a.gravidade}`));
  await s.from("inspection_damages").delete().eq("inspection_id", id);
  if (damages.length) {
    const { error: de } = await s.from("inspection_damages").insert(
      damages.map((d) => ({
        inspection_id: id,
        part_code: d.part_code,
        damage_type: d.damage_type,
        severity: d.severity,
        depth: d.depth ?? null,
        extent: d.extent ?? null,
        description: d.description ?? null,
        photo_index: d.photo_index,
        confidence: d.confidence ?? null,
        repair_action: d.repair_action ?? null,
        source: aiKeys.has(`${d.part_code}|${d.damage_type}|${d.severity}`) ? "ia" : "humano",
      })),
    );
    if (de) return NextResponse.json({ error: de.message }, { status: 500 });
  }

  const patch: Record<string, unknown> = {
    has_damage: b.tem_danos,
    summary: b.resumo,
    overall_severity: overallSeverity(damages),
    validation_status: status,
    validated_at: new Date().toISOString(),
    correction_notes: notes,
    needs_review: false,
    decision_note: b.note ?? null,
    updated_at: new Date().toISOString(),
  };
  // Se estava na fila de revisão, sai dela: com danos → Orçamento, sem danos → Finalizado.
  if (insp.phase === "revisao") patch.phase = b.tem_danos ? "orcamento" : "finalizado";

  const { error: ue } = await s.from("inspections").update(patch).eq("id", id);
  if (ue) return NextResponse.json({ error: ue.message }, { status: 500 });
  return NextResponse.json({ ok: true, status, notes });
}
