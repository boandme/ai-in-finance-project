import { driftAdjustedLevel, driftAdjustedP90, estimate, parseProfile, whatMoves } from "@/lib/model";
import ev from "@/model/evaluation.json";

const DRIFT_LEVEL = driftAdjustedLevel(ev.calibration);

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try { body = (await req.json()) ?? {}; } catch { return Response.json({ error: "Send JSON: { profile, savings?, oopMax? }" }, { status: 400 }); }
  const profile = parseProfile(body.profile);
  const num = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Math.max(0, Math.min(1e7, Number(v))) || 0);
  return Response.json({ profile, ...estimate(profile, { savings: num(body.savings), oopMax: num(body.oopMax) }), moves: whatMoves(profile).rows, drift: { level: +DRIFT_LEVEL.toFixed(3), p90: driftAdjustedP90(profile, DRIFT_LEVEL), covered: ev.calibration.find((c) => c.level === 0.9)?.observed ?? null } });
}
