# Mercava Hybrid Visualizer Design

> Continues the approved hosted product in `2026-06-24-hosted-vercel-site-design.md`. Does not replace Browserless, Mercava metanav mapping, Sofer, or Sefaria. Switches demo/fixture page assets off daf-yomi PDFs and adds interactive Mercava embeds beside screenshot marker overlays.

## Problem

Fixture demos currently show daf-yomi.com PDF renders (`scripts/capture-daf-yomi-fixtures.mjs` → `public/fixtures/daf-yomi/*.png`). Those static PDFs lack Mercava’s interactive 1:1 Aramaic highlight ↔ captioned translation at the bottom.

Mercava is working again. Live capture already targets Mercava via Browserless, but the visualizer UX is still screenshot-only and fixtures are still PDF-derived.

## Goal

Give readers Mercava’s interactive translation UI while preserving precise start/end marker pins on screenshots.

## Approved Direction

**Hybrid visualizer (preferred over embed-only or screenshot-only):**

For each half-page in the detected range:

1. Header with daf ref and external “Open in Mercava” link
2. Live Mercava iframe for interactive reading/translation
3. Compact marker strip: Mercava screenshot (or fixture PNG) with existing start/end pins

If the iframe fails (blocked framing, auth wall, load error), keep the marker strip and show a clear fallback link. Do not blank the page.

## Non-Goals

- Controlling Mercava’s internal highlight selection from our markers (cross-origin)
- Replacing Browserless as the capture provider
- Changing range-alignment scoring or Sefaria matching
- Requiring Mercava login for core product success (screenshots remain authoritative for pins)
- Embedding daf-yomi PDFs anywhere in the product path

## Current Baseline

- Live capture: `lib/services/browserless.ts` → `https://themercava.com/app/books/metanav/<id>`
- Mapping: Shabbat 2a = 2180, +4 per half-page
- Visualizer: `components/range-visualizer.tsx` overlays markers on `VisualizerPage.imageUrl`
- Fixtures: PDF download/convert script; assets under `public/fixtures/daf-yomi/`

## Architecture

```text
RangeVisualizer page stack
├── Page header (dafRef + Open in Mercava)
├── MercavaEmbed (iframe → mercavaPageUrl(dafRef))
│     └── onError / blocked → fallback link only
└── Marker strip (existing screenshot + pins)
      └── imageUrl from fixture PNG or Storage signed URL
```

URL helper remains the single source of truth:

```ts
mercavaPageUrl(dafRef) // already in lib/services/browserless.ts
```

## Data Model

Extend `VisualizerPage` (or a thin visualizer view model) with:

```ts
type VisualizerPage = {
  dafRef: string;
  imageUrl: string;          // screenshot for marker strip
  width: number;
  height: number;
  markers: VisualizerMarker[];
  mercavaUrl: string;        // embed + open-in-new-tab
};
```

`mercavaUrl` is derived from `dafRef` via existing metanav mapping; callers may pass it explicitly for tests.

Live shared/result views (`lib/analysis/analysis-view.ts`) must attach `mercavaUrl` when building pages from Storage screenshots.

## Fixture Capture Change

Replace PDF capture with Mercava screenshot capture:

- Update `scripts/capture-daf-yomi-fixtures.mjs` (or replace with a Mercava/Browserless-oriented script)
- Output remains `public/fixtures/daf-yomi/shabbat-{2a,2b,3a,3b}.png` (keep existing paths; do not rename)
- Prefer Browserless when `BROWSERLESS_API_TOKEN` is present; document local fallback
- Recalibrate markers only if screenshot geometry changes enough to break pins; otherwise keep existing marker JSON and update dimensions in fixture assets

Do not leave daf-yomi PDF URLs in active capture scripts.

## UX Rules

- Quiet operational UI; no marketing hero; no card chrome for the embed
- One composition per half-page: embed above, marker strip below
- Marker strip labeled so users understand it is the range overlay, not a second full study surface
- Zoom controls apply to the stack as today; iframe remains usable at default size
- Accessible labels on iframe title and marker controls
- Desktop and mobile: stack vertically; iframe min-height sufficient to show captioned translation region when Mercava layout allows

## Security / Embedding

- Use `https://themercava.com/...` URLs only (already validated mapping)
- iframe `title` required; sandbox only if it does not break Mercava (prefer no sandbox initially; revisit if needed)
- CSP: allow framing Mercava origins in `next.config` frame-src if required
- Never inject secrets into iframe URLs
- Do not scrape Mercava DOM from the browser for markers

## Error Handling

| Case | Behavior |
|------|----------|
| Iframe load error / blocked | Show fallback link; keep marker strip |
| Missing screenshot | Keep iframe if present; marker strip shows unavailable note; analysis may be `partial` as today |
| Mercava down during fixture regen | Fail the script with clear error; do not silently fall back to PDF |

## Testing

- Unit: `mercavaUrl` attached for fixture and live page builders
- Component: RangeVisualizer renders iframe `src` = mercava URL and still renders marker image/pins
- Component: fallback UI when embed marked unavailable (prop or simulated error state)
- Existing marker geometry tests remain green
- Browserless mapping tests unchanged
- Manual: open Shabbat 2 demo, click Aramaic in Mercava pane, confirm captioned translation; confirm pins still on strip

## Success Criteria

- Fixture demos no longer depend on daf-yomi PDF capture
- Each visualizer half-page shows Mercava embed + marker screenshot strip
- Start marker only on start page strip; end marker only on end page strip
- Live results use the same hybrid layout
- If Mercava framing fails, pins and Open-in-Mercava still work
- No secrets committed; no PDF capture path left active

## Implementation Notes

- Prefer extending `RangeVisualizer` over a parallel component to avoid dual UX
- Keep calibration mode focused on the marker strip (drag pins on screenshot), not the iframe
- Update copy that says “daf-yomi tzuras hadaf pages” to Mercava-oriented wording
