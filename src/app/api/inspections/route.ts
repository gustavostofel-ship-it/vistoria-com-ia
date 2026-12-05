import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import sharp from "sharp";
import { BUCKET, db } from "@/lib/supabase";
import { runAnalysis } from "@/lib/service";

export const maxDuration = 300;

const PLATE = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/; // antiga (ABC1234) e Mercosul (ABC1D23)
const DECLARED = ["nenhuma", "leve", "moderada", "grave"];
const MAX_FILES = 12;

export async function POST(req: Request) {
  const form = await req.formData();
  const plate = String(form.get("plate") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const brand = String(form.get("brand") ?? "").trim() || null;
  const model = String(form.get("model") ?? "").trim() || null;
  const declared = String(form.get("declared_severity") ?? "") || null;
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);

  if (plate && !PLATE.test(plate)) return NextResponse.json({ error: "Placa inválida." }, { status: 400 });
  if (declared && !DECLARED.includes(declared)) return NextResponse.json({ error: "Gravidade declarada inválida." }, { status: 400 });
  if (files.length === 0) return NextResponse.json({ error: "Envie ao menos uma foto." }, { status: 400 });
  if (files.length > MAX_FILES) return NextResponse.json({ error: `Máximo de ${MAX_FILES} fotos.` }, { status: 400 });

  const s = db();
  const id = randomUUID();

  // Normaliza: corrige rotação EXIF, limita a 1600px e converte para JPEG (menos custo/latência na IA).
  const paths: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const jpeg = await sharp(Buffer.from(await files[i].arrayBuffer()))
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
      const path = `${id}/${i + 1}.jpg`; // foto 1 a 12
      const { error } = await s.storage.from(BUCKET).upload(path, jpeg, { contentType: "image/jpeg" });
      if (error) throw error;
      paths.push(path);
    }
  } catch (e) {
    return NextResponse.json({ error: `Falha ao processar imagens: ${(e as Error).message}` }, { status: 400 });
  }

  const { error: ie } = await s.from("inspections").insert({
    id,
    plate: plate || null,
    brand,
    model,
    declared_severity: declared,
    phase: "triagem",
    status: "pending",
  });
  if (ie) return NextResponse.json({ error: ie.message }, { status: 500 });

  const { error: pe } = await s
    .from("inspection_photos")
    .insert(paths.map((storage_path, position) => ({ inspection_id: id, storage_path, position })));
  if (pe) return NextResponse.json({ error: pe.message }, { status: 500 });

  after(() => runAnalysis(id));
  return NextResponse.json({ id }, { status: 201 });
}
