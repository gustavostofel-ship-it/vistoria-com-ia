"use client";

import { useEffect, useState } from "react";

type Opt = { codigo: string; nome: string };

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

  const input = "w-full rounded-lg border border-[var(--line)] bg-transparent px-3 py-2 text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg space-y-3 rounded-xl bg-[var(--card)] p-5 shadow-xl">
        <h2 className="text-base font-bold">Nova vistoria</h2>
        <p className="text-xs text-[var(--muted)]">
          Marca e modelo são opcionais: se ficarem em branco, a IA tenta identificar pelas fotos.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs">
            Marca
            <input list="brands" value={brand} onChange={(e) => setBrand(e.target.value)} className={input} placeholder="Ex.: Chevrolet" />
            <datalist id="brands">
              {brands.map((b) => (
                <option key={b.codigo} value={b.nome} />
              ))}
            </datalist>
          </label>
          <label className="text-xs">
            Modelo
            <input list="models" value={model} onChange={(e) => setModel(e.target.value)} className={input} placeholder="Ex.: Onix" />
            <datalist id="models">
              {models.map((m) => (
                <option key={m.codigo} value={m.nome} />
              ))}
            </datalist>
          </label>
          <label className="text-xs">
            Placa
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              maxLength={8}
              className={`${input} font-mono`}
              placeholder="ABC1D23"
            />
          </label>
          <label className="text-xs">
            Gravidade declarada pelo cliente
            <select value={declared} onChange={(e) => setDeclared(e.target.value)} className={input}>
              <option value="">Não informada</option>
              <option value="nenhuma">Sem danos</option>
              <option value="leve">Leve</option>
              <option value="moderada">Moderada</option>
              <option value="grave">Grave</option>
            </select>
          </label>
        </div>

        <label className="block text-xs">
          Fotos (frente, laterais, traseira, detalhes dos danos — até 12)
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 12))}
            className={`${input} file:mr-3 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1 file:text-white`}
          />
          {files.length > 0 && <span className="text-[var(--muted)]">{files.length} foto(s) selecionada(s)</span>}
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-[var(--muted)]">
            Cancelar
          </button>
          <button disabled={busy || files.length === 0} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? "Enviando…" : "Enviar para análise"}
          </button>
        </div>
      </form>
    </div>
  );
}
