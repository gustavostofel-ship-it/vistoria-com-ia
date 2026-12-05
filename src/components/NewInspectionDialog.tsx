"use client";

import { CarFront, ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { btn, btnPrimary, input, label, Spinner } from "./badges";

type Opt = { codigo: string; nome: string };
const MAX = 12;

export default function NewInspectionDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [brands, setBrands] = useState<Opt[]>([]);
  const [models, setModels] = useState<Opt[]>([]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [plate, setPlate] = useState("");
  const [declared, setDeclared] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement>(null);

  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  useEffect(() => {
    fetch("/api/fipe")
      .then((r) => r.json())
      .then((j) => Array.isArray(j) && setBrands(j))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const b = brands.find((x) => x.nome.toLowerCase() === brand.toLowerCase());
    if (!b) return setModels([]);
    fetch(`/api/fipe?marca=${b.codigo}`)
      .then((r) => r.json())
      .then((j) => Array.isArray(j) && setModels(j))
      .catch(() => {});
  }, [brand, brands]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const imgs = Array.from(list).filter((f) => f.type.startsWith("image/"));
    setFiles((cur) => [...cur, ...imgs].slice(0, MAX));
    if (pick.current) pick.current.value = "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("plate", plate);
    fd.set("brand", brand);
    fd.set("model", model);
    fd.set("declared_severity", declared);
    files.forEach((f) => fd.append("photos", f));
    const res = await fetch("/api/inspections", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(json.error ?? "Erro ao enviar");
    onCreated();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Nova vistoria"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-center gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <CarFront className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-slate-900">Nova vistoria</h2>
            <p className="text-xs text-slate-500">Marca e modelo são opcionais: se ficarem em branco, a IA identifica pelas fotos.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>
              Marca
              <input list="brands" value={brand} onChange={(e) => setBrand(e.target.value)} className={`${input} mt-1.5 font-normal`} placeholder="Ex.: Renault" />
              <datalist id="brands">
                {brands.map((b) => (
                  <option key={b.codigo} value={b.nome} />
                ))}
              </datalist>
            </label>
            <label className={label}>
              Modelo
              <input list="models" value={model} onChange={(e) => setModel(e.target.value)} className={`${input} mt-1.5 font-normal`} placeholder="Ex.: Duster" />
              <datalist id="models">
                {models.map((m) => (
                  <option key={m.codigo} value={m.nome} />
                ))}
              </datalist>
            </label>
            <label className={label}>
              Placa
              <input
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                maxLength={8}
                className={`${input} mt-1.5 font-mono font-normal uppercase`}
                placeholder="ABC1D23"
              />
            </label>
            <label className={label}>
              Gravidade declarada pelo cliente
              <select value={declared} onChange={(e) => setDeclared(e.target.value)} className={`${input} mt-1.5 font-normal`}>
                <option value="">Não informada</option>
                <option value="nenhuma">Sem danos</option>
                <option value="leve">Leve</option>
                <option value="moderada">Moderada</option>
                <option value="grave">Grave</option>
              </select>
            </label>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className={label}>Fotos do veículo</span>
              <span className="text-xs text-slate-400">
                {files.length} de {MAX}
              </span>
            </div>
            <input ref={pick} type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files)} className="hidden" />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
              className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-4 transition-colors hover:border-blue-400"
            >
              {files.length === 0 ? (
                <button type="button" onClick={() => pick.current?.click()} className="flex w-full flex-col items-center gap-2 py-6 text-slate-500">
                  <ImagePlus className="h-8 w-8 text-blue-500" />
                  <span className="text-sm font-medium text-slate-700">Clique ou arraste as fotos aqui</span>
                  <span className="text-xs">Frente, laterais, traseira e detalhes dos danos. Até {MAX} fotos.</span>
                </button>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {previews.map((src, i) => (
                    <div key={src} className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                      <span className="absolute left-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-md bg-blue-600 px-1.5 text-xs font-bold text-white shadow">
                        {i + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFiles((cur) => cur.filter((_, k) => k !== i))}
                        aria-label={`Remover foto ${i + 1}`}
                        className="absolute right-1.5 top-1.5 rounded-md bg-slate-900/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {files.length < MAX && (
                    <button
                      type="button"
                      onClick={() => pick.current?.click()}
                      className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 hover:border-blue-400 hover:text-blue-600"
                    >
                      <ImagePlus className="h-5 w-5" /> Adicionar
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button type="button" onClick={onClose} className={btn}>
            Cancelar
          </button>
          <button disabled={busy || files.length === 0} className={btnPrimary}>
            {busy ? (
              <>
                <Spinner /> Enviando…
              </>
            ) : (
              "Enviar para análise"
            )}
          </button>
        </footer>
      </form>
    </div>
  );
}
