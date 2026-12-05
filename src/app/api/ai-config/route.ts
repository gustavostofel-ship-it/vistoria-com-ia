import { NextResponse } from "next/server";
import { z } from "zod";
import { defaultTemplate, REQUIRED_PLACEHOLDERS } from "@/lib/ai/prompt";
import { getCorrections, getSettings, MODELS } from "@/lib/settings";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MIGRATION_HINT = "Rode supabase/migrations/002_training.sql no SQL Editor do Supabase.";

export async function GET() {
  const s = db();
  const { settings, persisted } = await getSettings();

  const versions = await s
    .from("ai_prompt_versions")
    .select("id, instructions, model, note, created_at")
    .order("created_at", { ascending: false })
    .limit(30);

  const count = async (status: string) =>
    (await s.from("inspections").select("id", { count: "exact", head: true }).eq("validation_status", status)).count ?? 0;
  const [confirmada, corrigida] = await Promise.all([count("confirmada"), count("corrigida")]);

  const corrections = await getCorrections(settings.corrections_limit);

  return NextResponse.json({
    persisted,
    migrationHint: persisted ? null : MIGRATION_HINT,
    settings,
    defaultInstructions: defaultTemplate(),
    versions: versions.data ?? [],
    stats: { confirmada, corrigida },
    corrections,
    models: MODELS,
  });
}

const Put = z.object({
  instructions: z.string().max(30000).nullable(),
  model: z.string().nullable(),
  review_confidence: z.number().min(0).max(1),
  auto_budget_max_severity: z.enum(["leve", "moderada", "grave"]),
  use_corrections: z.boolean(),
  corrections_limit: z.number().int().min(1).max(50),
  note: z.string().max(200).optional(),
});

export async function PUT(req: Request) {
  const parsed = Put.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const b = parsed.data;

  if (b.model && !MODELS.some((m) => m.id === b.model))
    return NextResponse.json({ error: "Modelo não permitido." }, { status: 400 });

  // Texto igual ao padrão = salvar null, para o padrão continuar evoluindo com o sistema.
  let instructions = b.instructions?.trim() ? b.instructions : null;
  if (instructions && instructions.trim() === defaultTemplate().trim()) instructions = null;

  if (instructions) {
    const missing = REQUIRED_PLACEHOLDERS.filter((p) => !instructions!.includes(p));
    if (missing.length)
      return NextResponse.json(
        { error: `As instruções precisam conter ${missing.join(" e ")}: é onde o sistema coloca a lista de peças e tipos de avaria.` },
        { status: 400 },
      );
  }

  const s = db();
  const { error } = await s.from("ai_settings").upsert({
    id: 1,
    instructions,
    model: b.model,
    review_confidence: b.review_confidence,
    auto_budget_max_severity: b.auto_budget_max_severity,
    use_corrections: b.use_corrections,
    corrections_limit: b.corrections_limit,
    updated_at: new Date().toISOString(),
  });
  if (error) return NextResponse.json({ error: `${error.message}. ${MIGRATION_HINT}` }, { status: 500 });

  if (instructions) {
    const last = await s.from("ai_prompt_versions").select("instructions").order("created_at", { ascending: false }).limit(1);
    if (last.data?.[0]?.instructions !== instructions) {
      await s.from("ai_prompt_versions").insert({ instructions, model: b.model, note: b.note || null });
    }
  }
  return NextResponse.json({ ok: true });
}
