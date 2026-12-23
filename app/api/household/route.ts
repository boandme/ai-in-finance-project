import { NextResponse } from "next/server";
import { household, parseProfile } from "@/lib/model";

export async function POST(req: Request) {
  let body: { members?: unknown[]; savings?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Send JSON: { members: [profile, ...], savings? }" }, { status: 400 }); }
  if (!Array.isArray(body.members) || !body.members.length) return NextResponse.json({ error: "Add at least one household member." }, { status: 400 });
  if (body.members.length > 8) return NextResponse.json({ error: "Up to 8 household members." }, { status: 400 });
  const members = body.members.map(parseProfile);
  const savings = body.savings === undefined || body.savings === "" ? undefined : Math.max(0, Number(body.savings) || 0);
  return NextResponse.json(household(members, { savings, draws: 20000, seed: 2026 }));
}
