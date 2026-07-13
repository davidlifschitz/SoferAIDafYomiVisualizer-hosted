import { createClient } from "@/lib/supabase/server";

export type DashboardAnalysisStatus =
  | "pending"
  | "processing"
  | "partial"
  | "complete"
  | "failed"
  | string;

export type DashboardAnalysisSummary = {
  id: string;
  status: DashboardAnalysisStatus;
  workflowStage?: string | null;
  title: string;
  startRef: string | null;
  endRef: string | null;
  confidence: number | null;
  createdAt: string;
};

type DashboardAnalysisRow = {
  id: string;
  status: string;
  created_at: string;
  workflow_stage: string | null;
  report_payload: unknown;
  canonical_lectures:
    | {
        title: string | null;
      }
    | {
        title: string | null;
      }[]
    | null;
};

type ReportPayload = {
  source?: {
    title?: unknown;
  };
  range?: {
    start?: {
      id?: unknown;
    } | null;
    end?: {
      id?: unknown;
    } | null;
    confidence?: unknown;
  } | null;
};

export function formatAnalysisCardTitle(
  analysis: DashboardAnalysisSummary,
): string {
  return analysis.title.trim() || "Untitled shiur";
}

export function formatAnalysisRangeSummary(
  analysis: DashboardAnalysisSummary,
): string {
  if (!analysis.startRef || !analysis.endRef) {
    if (analysis.status === "failed") {
      return "Analysis failed.";
    }

    const status = formatStatusLabel(analysis.workflowStage ?? analysis.status);
    return `${status} is in progress.`;
  }

  const confidence =
    typeof analysis.confidence === "number"
      ? Math.round(analysis.confidence * 100)
      : null;

  return `Start ${analysis.startRef} · End ${analysis.endRef}${
    confidence === null ? "" : ` · Confidence ~${confidence}%`
  }`;
}

export async function listDashboardAnalyses(
  limit = 10,
): Promise<DashboardAnalysisSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, status, created_at, workflow_stage, report_payload, canonical_lectures(title)",
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return (data as DashboardAnalysisRow[]).map(mapDashboardAnalysisRow);
}

function mapDashboardAnalysisRow(
  row: DashboardAnalysisRow,
): DashboardAnalysisSummary {
  const lecture = Array.isArray(row.canonical_lectures)
    ? row.canonical_lectures[0] ?? null
    : row.canonical_lectures;
  const report = row.report_payload as ReportPayload | null;
  const range = report?.range ?? null;
  const reportTitle =
    typeof report?.source?.title === "string" ? report.source.title : null;

  return {
    id: row.id,
    status: row.status,
    workflowStage: row.workflow_stage,
    title: lecture?.title ?? reportTitle ?? "YUTorah shiur",
    startRef: typeof range?.start?.id === "string" ? range.start.id : null,
    endRef: typeof range?.end?.id === "string" ? range.end.id : null,
    confidence:
      typeof range?.confidence === "number" ? range.confidence : null,
    createdAt: row.created_at,
  };
}

function formatStatusLabel(status: string): string {
  const label = status.replace(/[_-]+/g, " ").trim() || "Analysis";
  return label.charAt(0).toUpperCase() + label.slice(1);
}
