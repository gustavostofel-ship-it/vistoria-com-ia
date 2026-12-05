"use client";

import { CarFront, ClipboardCheck, Menu, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  { href: "/", label: "Vistorias", icon: ClipboardCheck },
  { href: "/treinamento", label: "Treinamento da IA", icon: Sparkles },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-900/40">
        <CarFront className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <p className="text-[17px] font-semibold tracking-tight text-white">Vistoria IA</p>
        <p className="text-xs text-blue-200/70">Análise por imagem</p>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col bg-navy-900 px-4 py-6">
      <div className="px-2">
        <Brand />
      </div>

      <p className="mt-9 px-3 text-[11px] font-semibold uppercase tracking-wider text-blue-200/50">Menu</p>
      <nav className="mt-2 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-white/10 text-white" : "text-blue-100/70 hover:bg-white/5 hover:text-white"
              }`}
            >
              {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-blue-400" />}
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs font-semibold text-white">Como o fluxo funciona</p>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-blue-100/70">
          <li className="flex gap-2">
            <i className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
            Sem avarias: aprovada e finalizada automaticamente.
          </li>
          <li className="flex gap-2">
            <i className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
            Com avarias: um perito valida a análise.
          </li>
        </ul>
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);

  return (
    <div className="min-h-screen bg-page">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
        <Brand />
        <button onClick={() => setOpen(true)} aria-label="Abrir menu" className="rounded-lg p-2 text-white hover:bg-white/10">
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-navy-950/60 lg:hidden" onClick={() => setOpen(false)} />
          <aside className="fixed inset-y-0 right-0 z-50 w-72 lg:hidden">
            <button onClick={() => setOpen(false)} aria-label="Fechar menu" className="absolute right-3 top-3 z-10 rounded-lg p-2 text-white hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </>
      )}

      <div className="flex min-h-screen flex-col lg:pl-64">{children}</div>
    </div>
  );
}
