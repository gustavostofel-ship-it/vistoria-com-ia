import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vistoria IA",
  description: "Vistoria veicular por fotos com IA: avarias, gravidade e fluxo kanban.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
