const SEV: Record<string, { label: string; cls: string }> = {
  nenhuma: { label: "Sem danos", cls: "bg-emerald-500/15 text-emerald-600" },
  leve: { label: "Leve", cls: "bg-yellow-500/15 text-yellow-600" },
  moderada: { label: "Moderada", cls: "bg-orange-500/15 text-orange-600" },
  grave: { label: "Grave", cls: "bg-red-500/15 text-red-600" },
};

export function SeverityBadge({ value }: { value: string | null }) {
  if (!value) return null;
  const s = SEV[value] ?? { label: value, cls: "bg-slate-500/15 text-slate-500" };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.cls}`}>{s.label}</span>;
}

export function Pill({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "amber" | "red" | "blue" }) {
  const tones = {
    slate: "bg-slate-500/15 text-slate-500",
    amber: "bg-amber-500/15 text-amber-600",
    red: "bg-red-500/15 text-red-600",
    blue: "bg-blue-500/15 text-blue-600",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>{children}</span>;
}
