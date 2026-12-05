import { NextResponse } from "next/server";
import { BUCKET, db } from "@/lib/supabase";
import type { InspectionCard } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = db();
  const [{ data: phases, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
    s.from("phases").select("*").order("position"),
    s
      .from("inspections")
      .select(
        "id, plate, brand, model, phase, status, has_damage, overall_severity, needs_review, safety_risk, divergence, decision, created_at, inspection_photos(storage_path, position), inspection_damages(id)",
      )
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  if (e1 || e2) return NextResponse.json({ error: (e1 ?? e2)!.message }, { status: 500 });

  const firstPaths = (rows ?? []).map((r) => {
    const photos = [...(r.inspection_photos ?? [])].sort((a, b) => a.position - b.position);
    return photos[0]?.storage_path ?? null;
  });
  const toSign = firstPaths.filter((x): x is string => !!x);
  const signed = toSign.length ? (await s.storage.from(BUCKET).createSignedUrls(toSign, 3600)).data ?? [] : [];
  const urlByPath = new Map(signed.map((x) => [x.path, x.signedUrl]));

  const inspections: InspectionCard[] = (rows ?? []).map((r, i) => ({
    id: r.id,
    plate: r.plate,
    brand: r.brand,
    model: r.model,
    phase: r.phase,
    status: r.status,
    has_damage: r.has_damage,
    overall_severity: r.overall_severity,
    needs_review: r.needs_review,
    safety_risk: r.safety_risk,
    divergence: r.divergence,
    decision: r.decision,
    thumb: firstPaths[i] ? (urlByPath.get(firstPaths[i]!) ?? null) : null,
    damage_count: r.inspection_damages?.length ?? 0,
    photo_count: r.inspection_photos?.length ?? 0,
    created_at: r.created_at,
  }));

  return NextResponse.json({ phases, inspections });
}
