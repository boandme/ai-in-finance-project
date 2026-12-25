import { parseProfile, type Profile } from "./model";

/**
 * The answers as a short query string, for a link the person copies on purpose (to share with a partner, or to
 * come back next year). Nothing is sent anywhere: the page reads the link in the browser.
 */
export function answersToQuery(p: Profile, savings: string, oopMax: string): string {
  const q = new URLSearchParams({
    a: String(p.age), s: p.female ? "f" : "m", r: String(p.region), i: String(p.income), c: p.coverage,
    h: String(p.health), m: String(p.mental), d: p.conditions.join("."),
  });
  if (savings) q.set("sv", savings.replace(/[^0-9]/g, ""));
  if (oopMax) q.set("mx", oopMax.replace(/[^0-9]/g, ""));
  return q.toString();
}

/** Reads a link made by answersToQuery; unknown or out-of-range values fall back as parseProfile does. Null without answers. */
export function queryToAnswers(search: string): { profile: Profile; savings: string; oopMax: string } | null {
  const q = new URLSearchParams(search);
  if (!q.has("a")) return null;
  const profile = parseProfile({
    age: Number(q.get("a")), female: q.get("s") === "f", region: Number(q.get("r")), income: Number(q.get("i")), coverage: q.get("c"),
    health: Number(q.get("h")), mental: Number(q.get("m")), conditions: (q.get("d") ?? "").split(".").filter(Boolean),
  });
  const digits = (v: string | null) => (v ?? "").replace(/[^0-9]/g, "").slice(0, 8);
  return { profile, savings: digits(q.get("sv")), oopMax: digits(q.get("mx")) };
}
