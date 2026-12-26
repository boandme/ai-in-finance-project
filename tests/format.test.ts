import { describe, expect, it } from "vitest";
import { dollars, pct1 } from "../lib/format";

describe("pct1", () => {
  it("rounds halves away from zero and drops the sign", () => {
    expect(pct1(-3.55)).toBe("3.6");
    expect(pct1(-10.31)).toBe("10.3");
    expect(pct1(1.44)).toBe("1.4");
    expect(pct1(0)).toBe("0.0");
  });
});

describe("dollars as typed", () => {
  it("drops cents, commas and the dollar sign, never folding cents into the amount", () => {
    expect(dollars("1000.50")).toBe("1000");
    expect(dollars("$1,000")).toBe("1000");
    expect(dollars("2500")).toBe("2500");
    expect(dollars("")).toBe("");
  });
});
