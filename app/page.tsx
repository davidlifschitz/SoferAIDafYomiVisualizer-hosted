import Link from "next/link";

import { AnalysisForm } from "@/components/analysis-form";
import { AppShell } from "@/components/app-shell";
import { CreditBalance } from "@/components/credit-balance";
import {
  formatAnalysisCardTitle,
  formatAnalysisRangeSummary,
  listDashboardAnalyses,
} from "@/lib/analysis/dashboard";
import {
  formatDemoCardTitle,
  formatRangeSummary,
  listDemoAnalyses,
} from "@/lib/fixtures/demo-analyses";

export default async function Home() {
  const recentAnalyses = await listDashboardAnalyses();
  const demoAnalyses = listDemoAnalyses();

  return (
    <AppShell activePath="/">
      <section className="dashboard-top" aria-labelledby="dashboard-title">
        <div className="dashboard-heading">
          <p className="eyebrow">Analysis workspace</p>
          <h1 id="dashboard-title">Daf Shiur Visualizer</h1>
          <p>
            Submit a YUTorah Daf Yomi shiur for live analysis, track recent jobs, and use credits
            for new Sofer transcriptions.
          </p>
        </div>
        <CreditBalance />
      </section>

      <div className="dashboard-grid">
        <AnalysisForm />

        {recentAnalyses.length > 0 ? (
          <section className="recent-results" aria-labelledby="recent-results-title">
            <div className="panel-heading">
              <h2 id="recent-results-title">Recent analyses</h2>
              <p>
                Your latest YUTorah submissions appear here with workflow status and detected daf
                range when available.
              </p>
            </div>

            {recentAnalyses.map((analysis) => (
              <article key={analysis.id} className="result-card">
                <div>
                  <h3>{formatAnalysisCardTitle(analysis)}</h3>
                  <p>{formatAnalysisRangeSummary(analysis)}</p>
                </div>
                <span className="form-note">
                  {analysis.startRef && analysis.endRef ? "Detected range" : "In progress"}
                </span>
              </article>
            ))}
          </section>
        ) : null}

        <section className="recent-results" aria-labelledby="fixture-results-title">
          <div className="panel-heading">
            <h2 id="fixture-results-title">Fixture demos</h2>
            <p>
              Open precomputed Shabbat analyses as examples of the completed visualizer. Each demo
              shows detected range, confidence, and calibrated start/end markers on daf-yomi pages.
            </p>
          </div>

          {demoAnalyses.map((analysis) => (
            <article key={analysis.id} className="result-card">
              <div>
                <h3>{formatDemoCardTitle(analysis)}</h3>
                <p>{formatRangeSummary(analysis)}</p>
              </div>
              <Link
                className="button-secondary result-card-link"
                href={`/analyses/${analysis.id}`}
              >
                Open visualizer
              </Link>
            </article>
          ))}

          <p className="form-note">
            Browse all demos without signing in from the{" "}
            <Link href="/library">public library</Link>.
          </p>
        </section>
      </div>
    </AppShell>
  );
}