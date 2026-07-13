import { describe, expect, it } from "vitest";

import { buildShabbat2DemoAnalysis } from "@/lib/fixtures/shabbat-2-analysis";
import { buildShabbat3DemoAnalysis } from "@/lib/fixtures/shabbat-3-analysis";

describe("fixture visualizer page Mercava URLs", () => {
  it("attaches Shabbat 2 page URLs for metanav 2180 and 2184", () => {
    const analysis = buildShabbat2DemoAnalysis();

    expect(analysis.pages.map((page) => page.mercavaUrl)).toEqual([
      "https://themercava.com/app/books/metanav/2180",
      "https://themercava.com/app/books/metanav/2184",
    ]);
  });

  it("attaches Shabbat 3 page URLs for metanav 2184, 2188, and 2192", () => {
    const analysis = buildShabbat3DemoAnalysis();

    expect(analysis.pages.map((page) => page.mercavaUrl)).toEqual([
      "https://themercava.com/app/books/metanav/2184",
      "https://themercava.com/app/books/metanav/2188",
      "https://themercava.com/app/books/metanav/2192",
    ]);
  });
});
