import { NextResponse } from "next/server";
import sharp from "sharp";
import { analyzeImages } from "@/lib/ai/analyze";
import { REQUIRED_PLACEHOLDERS } from "@/lib/ai/prompt";
import { getSettings, MODELS, resolvePrompt } from "@/lib/settings";

export const maxDuration = 120;

/** Sandbox: roda a IA com o RASCUNHO das instruções, sem criar vistoria nem gravar nada. */
export async function POST(req: Request) {
  const form = await req.formData();
  const draft = String(form.get("instructions") ?? "").trim() || undefined;
  const model = String(form.get("model") ?? "") || undefined;
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length === 0) return NextResponse.json({ error: "Envie ao menos uma foto." }, { status: 400 });
  if (files.length > 6) return NextResponse.json({ error: "No teste, use até 6 fotos." }, { status: 400 });
  if (model && !MODELS.some((m) => m.id === model)) return NextResponse.json({ error: "Modelo não permitido." }, { status: 400 });
  if (draft) {
    const missing = REQUIRED_PLACEHOLDERS.filter((p) => !draft.includes(p));
    if (missing.length) return NextResponse.json({ error: `As instruções precisam conter ${missing.join(" e ")}.` }, { status: 400 });
  }

  try {
    const imgs = await Promise.all(
      files.map(async (f) =>
        sharp(Buffer.from(await f.arrayBuffer()))
          .rotate()
          .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer(),
      ),
    );
    const { settings } = await getSettings();
    const { system } = await resolvePrompt(settings, draft);
    const out = await analyzeImages(imgs, { system, model: model ?? settings.model ?? undefined });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
