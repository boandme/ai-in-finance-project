import { NextResponse } from "next/server";
import { estimate, parseProfile } from "@/lib/model";

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Send JSON: { profile, savings?, oopMax? }" }, { status: 400 }); }
  const profile = parseProfile(body.profile);
  const num = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Math.max(0, Math.min(1e7, Number(v))) || 0);
  return NextResponse.json({ profile, ...estimate(profile, { savings: num(body.savings), oopMax: num(body.oopMax) }) });
}
