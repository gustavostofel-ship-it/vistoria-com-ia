import { after, NextResponse } from "next/server";
import { runAnalysis } from "@/lib/service";

export const maxDuration = 300;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  after(() => runAnalysis(id));
  return NextResponse.json({ ok: true }, { status: 202 });
}
