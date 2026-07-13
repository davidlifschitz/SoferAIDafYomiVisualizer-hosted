import { describe, expect, it } from "vitest";

import {
  formatAnalysisCardTitle,
  formatAnalysisRangeSummary,
  type DashboardAnalysisSummary,
} from "@/lib/analysis/dashboard";

describe("dashboard analysis helpers", () => {
  const sample: DashboardAnalysisSummary = {
    id: "analysis-1",
    status: "complete",
    title: "Shabbos Daf 02",
    startRef: "Shabbat 2a:1",
    endRef: "Shabbat 2b:14",
    confidence: 0.53,
    createdAt: "2026-06-24T12:00:00.000Z",
  };

  it("formats card title from lecture title", () => {
    expect(formatAnalysisCardTitle(sample)).toBe("Shabbos Daf 02");
  });

  it("formats range summary with confidence as a percent", () => {
    expect(formatAnalysisRangeSummary(sample)).toBe(
      "Start Shabbat 2a:1 · End Shabbat 2b:14 · Confidence ~53%",
    );
  });

  it("handles missing range as status-based in-progress copy", () => {
    expect(
      formatAnalysisRangeSummary({
        ...sample,
        status: "transcribing",
        startRef: null,
        endRef: null,
        confidence: null,
      }),
    ).toBe("Transcribing is in progress.");
  });
});
