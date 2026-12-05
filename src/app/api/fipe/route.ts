import { NextResponse } from "next/server";

// Proxy da API pública da Tabela FIPE (parallelum) para preencher marca/modelo sem digitar.
const BASE = "https://parallelum.com.br/fipe/api/v1/carros";

export async function GET(req: Request) {
  const marca = new URL(req.url).searchParams.get("marca");
  if (marca && !/^\d+$/.test(marca)) return NextResponse.json({ error: "marca inválida" }, { status: 400 });
  const url = marca ? `${BASE}/marcas/${marca}/modelos` : `${BASE}/marcas`;
  try {
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    return NextResponse.json(marca ? json.modelos : json);
  } catch {
    return NextResponse.json([], { status: 200 }); // FIPE fora do ar: o formulário aceita texto livre
  }
}
