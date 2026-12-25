/** Absolute value of a percentage to one decimal, rounding halves away from zero (3.55 -> "3.6"), as in the writeup. */
export function pct1(x: number): string {
  return (Math.round(Math.abs(x) * 10 + 1e-9) / 10).toFixed(1);
}
