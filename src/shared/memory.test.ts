import { describe, expect, it } from "vitest";

import { MEMORY_BUDGET, clampScrollback } from "./memory";

describe("clampScrollback", () => {
  it("keeps values inside the supported range", () => {
    expect(clampScrollback(0)).toBe(MEMORY_BUDGET.minScrollbackLines);
    expect(clampScrollback(5000)).toBe(5000);
    expect(clampScrollback(50_000)).toBe(MEMORY_BUDGET.maxScrollbackLines);
  });

  it("falls back to the budget default for invalid input", () => {
    expect(clampScrollback(Number.NaN)).toBe(MEMORY_BUDGET.scrollbackLines);
  });
});
