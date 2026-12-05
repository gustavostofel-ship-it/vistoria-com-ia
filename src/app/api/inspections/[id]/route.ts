import { NextResponse } from "next/server";
import { z } from "zod";
import { PHASES } from "@/lib/catalog";
import { BUCKET, db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const s = db();
  const { data, error } = await s
    .from("inspections")
    .select("*, inspection_photos(storage_path, position), inspection_damages(*, vehicle_parts(name), damage_types(name))")
    .eq("id", id)
    .single();
  if (error || !data) return NextResponse.json({ error: "Vistoria não encontrada." }, { status: 404 });

  const photos = [...(data.inspection_photos ?? [])].sort((a, b) => a.position - b.position);
  const signed = photos.length
    ? (await s.storage.from(BUCKET).createSignedUrls(photos.map((p) => p.storage_path), 3600)).data ?? []
    : [];
  const urlByPath = new Map(signed.map((x) => [x.path, x.signedUrl]));

  const { inspection_photos: _omit, ...rest } = data;
  void _omit;
  return NextResponse.json({
    ...rest,
    photos: photos.map((p) => ({ url: urlByPath.get(p.storage_path) ?? "", position: p.position })),
  });
}

const Patch = z.object({
  phase: z.enum(PHASES.map((p) => p.slug) as [string, ...string[]]).optional(),
  decision: z.enum(["aprovada", "negada"]).nullable().optional(),
  decision_note: z.string().max(1000).nullable().optional(),
});

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });

  const patch: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
  // Decisão humana tira o card da fila de revisão.
  if (parsed.data.decision) {
    patch.needs_review = false;
    if (!parsed.data.phase) patch.phase = parsed.data.decision === "aprovada" ? "orcamento" : "finalizado";
  }
  const { error } = await db().from("inspections").update(patch).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
