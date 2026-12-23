import { describe, expect, it } from "vitest";

import { formatBaht } from "./money";

describe("formatBaht", () => {
  it("adds the baht sign and groups thousands", () => {
    expect(formatBaht(1234567)).toBe("฿1,234,567");
  });

  it("shows zero", () => {
    expect(formatBaht(0)).toBe("฿0");
  });
});
