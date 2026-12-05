import { analyzeImages } from "./ai/analyze";
import { decidePhase, hasDivergence } from "./routing";
import { getSettings, resolvePrompt } from "./settings";
import { BUCKET, db } from "./supabase";

/** Roda a IA numa vistoria já criada, grava avarias, decide a fase e registra o custo. */
export async function runAnalysis(id: string): Promise<void> {
  const s = db();
  await s.from("inspections").update({ status: "analyzing", phase: "analise", error: null }).eq("id", id);
  // Reanálise zera a validação anterior. Separado porque depende da migration 002 (falha sem travar a análise).
  await s.from("inspections").update({ validation_status: null, validated_at: null, correction_notes: [] }).eq("id", id);

  let promptVersion = "-";
  try {
    const { data: photos, error: pe } = await s
      .from("inspection_photos")
      .select("storage_path, position")
      .eq("inspection_id", id)
      .order("position");
    if (pe) throw pe;
    if (!photos?.length) throw new Error("Vistoria sem fotos.");

    const buffers: Buffer[] = [];
    for (const ph of photos) {
      const { data, error } = await s.storage.from(BUCKET).download(ph.storage_path);
      if (error || !data) throw new Error(`Falha ao baixar foto ${ph.storage_path}`);
      buffers.push(Buffer.from(await data.arrayBuffer()));
    }

    const { data: insp } = await s.from("inspections").select("*").eq("id", id).single();

    // Instruções, modelo e limites vêm da tela "Treinamento da IA" (com fallback para o padrão).
    const { settings } = await getSettings();
    const { system, version } = await resolvePrompt(settings);
    promptVersion = version;

    const out = await analyzeImages(buffers, { system, model: settings.model ?? undefined });
    const r = out.result;
    const route = decidePhase(r);

    await s.from("inspection_damages").delete().eq("inspection_id", id);
    if (r.avarias.length) {
      const { error } = await s.from("inspection_damages").insert(
        r.avarias.map((a) => ({
          inspection_id: id,
          part_code: a.peca,
          damage_type: a.tipo,
          severity: a.gravidade,
          depth: a.profundidade,
          extent: a.extensao,
          description: a.descricao,
          photo_index: Math.min(Math.max(a.foto_numero - 1, 0), photos.length - 1),
          confidence: a.confianca,
          repair_action: a.acao_reparo,
        })),
      );
      if (error) throw error;
    }

    await s
      .from("inspections")
      .update({
        status: "done",
        phase: route.phase,
        route_reason: route.reason,
        has_damage: r.tem_danos,
        overall_severity: r.gravidade_geral,
        summary: r.resumo,
        confidence: r.confianca_geral,
        needs_review: route.phase === "revisao",
        decision: route.autoApprove ? "aprovada" : null,
        decision_note: route.autoApprove ? "Aprovada automaticamente pela IA: nenhuma avaria detectada." : null,
        safety_risk: r.possivel_risco_seguranca,
        divergence: hasDivergence(insp?.declared_severity ?? null, r.gravidade_geral),
        brand: insp?.brand || r.veiculo.marca,
        model: insp?.model || r.veiculo.modelo,
        color: insp?.color || r.veiculo.cor,
        body_type: insp?.body_type || r.veiculo.tipo_carroceria,
        ai_raw: r,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    await s.from("ai_runs").insert({
      inspection_id: id,
      model: out.model,
      prompt_version: promptVersion,
      input_tokens: out.usage.input,
      output_tokens: out.usage.output,
      latency_ms: out.latencyMs,
      status: "ok",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await s
      .from("inspections")
      .update({ status: "error", phase: "revisao", needs_review: true, error: msg, route_reason: "Erro na análise da IA" })
      .eq("id", id);
    await s.from("ai_runs").insert({ inspection_id: id, model: "-", prompt_version: promptVersion, status: "error", error: msg });
  }
}
