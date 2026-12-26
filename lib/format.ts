/** Absolute value of a percentage to one decimal, rounding halves away from zero (3.55 -> "3.6"), as in the writeup. */
export function pct1(x: number): string {
  return (Math.round(Math.abs(x) * 10 + 1e-9) / 10).toFixed(1);
}

/** A dollar amount as typed ("$1,000", "1000.50") as whole dollars in digits; cents are dropped, never folded in ("1000.50" is 1000, not 100050). */
export function dollars(typed: string): string {
  return typed.split(".")[0].replace(/[^0-9]/g, "").slice(0, 9);
}
