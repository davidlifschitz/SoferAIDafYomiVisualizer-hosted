import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DafYomiReport } from "@/lib/domain/report";

const mocks = vi.hoisted(() => ({
  getByPublicId: vi.fn(),
  getAnalysisReport: vi.fn(),
  getSignedUrl: vi.fn(),
  from: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/analysis/result-store", () => ({
  createResultStore: () => ({
    getByPublicId: mocks.getByPublicId,
    getAnalysisReport: mocks.getAnalysisReport,
  }),
}));

vi.mock("@/lib/services/storage-runtime", () => ({
  createAnalysisStorageClient: () => ({
    getSignedUrl: mocks.getSignedUrl,
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: mocks.from,
  }),
}));

import { loadSharedResultView, toVisualizerPage } from "@/lib/analysis/analysis-view";

const report: DafYomiReport = {
  generatedAt: "2026-06-25T00:00:00.000Z",
  status: "complete",
  source: {
    lectureUrl: "https://www.yutorah.org/lectures/lecture.cfm/948110",
    title: "Original title",
    speaker: "Rabbi Aryeh Lebowitz",
  },
  transcript: {
    source: "sofer",
    textPreview: "Today's daf is Shabbos Daf Beis.",
  },
  sefaria: {
    refs: ["Shabbat 2a"],
    pages: [],
  },
  range: {
    start: null,
    end: null,
    confidence: 0.5,
    startCandidates: [],
    endCandidates: [],
    windows: { first: "", last: "" },
  },
};

describe("toVisualizerPage", () => {
  it("attaches the Mercava metanav URL for Shabbat 2a", () => {
    const page = toVisualizerPage({
      dafRef: "Shabbat 2a",
      imageUrl: "https://signed.example/shabbat-2a.png",
      width: 1280,
      height: 720,
    });

    expect(page).toEqual({
      dafRef: "Shabbat 2a",
      imageUrl: "https://signed.example/shabbat-2a.png",
      width: 1280,
      height: 720,
      markers: [],
      mercavaUrl: "https://themercava.com/app/books/metanav/2180",
    });
  });
});

describe("loadSharedResultView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("attaches Mercava URLs to live visualizer pages", async () => {
    mocks.getByPublicId.mockResolvedValue({
      id: "result-1",
      userId: "user-1",
      analysisId: "analysis-1",
      publicationMode: "unlisted",
      publicId: "public-1",
      title: "Shared title",
      manualStartRef: null,
      manualEndRef: null,
    });
    mocks.getAnalysisReport.mockResolvedValue(report);
    mocks.getSignedUrl.mockResolvedValue("https://signed.example/shabbat-2a.png");

    const order = vi.fn(async () => ({
      data: [
        {
          daf_ref: "Shabbat 2a",
          storage_path: "analysis-1/shabbat-2a.png",
          image_width: 1280,
          image_height: 720,
          page_number: 1,
        },
      ],
    }));
    const eq = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ eq }));
    mocks.from.mockReturnValue({ select });

    const view = await loadSharedResultView("public-1");

    expect(view?.pages).toEqual([
      {
        dafRef: "Shabbat 2a",
        imageUrl: "https://signed.example/shabbat-2a.png",
        width: 1280,
        height: 720,
        markers: [],
        mercavaUrl: "https://themercava.com/app/books/metanav/2180",
      },
    ]);
  });
});
