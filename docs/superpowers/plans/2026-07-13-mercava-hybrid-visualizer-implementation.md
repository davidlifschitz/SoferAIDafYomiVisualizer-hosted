# Mercava Hybrid Visualizer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Parallel execution:** Tasks A–E have disjoint file ownership and MUST run in isolated git worktrees/branches in parallel. Integrator merges into `cursor/mercava-hybrid-visualizer-7166`.

**Goal:** Add interactive Mercava iframes beside screenshot marker strips, and retire daf-yomi PDF fixture capture.

**Architecture:** Extend `VisualizerPage` with `mercavaUrl`. `MercavaEmbed` renders the iframe with fallback. `RangeVisualizer` stacks embed above the existing marker screenshot. Live page builders attach Mercava URLs. Capture script uses Browserless→Mercava only.

**Tech Stack:** Next.js App Router, React, TypeScript, Vitest, Testing Library, existing `mercavaPageUrl` helper.

**Base branch:** `cursor/mercava-hybrid-visualizer-7166`

**Parallel branches:**
- A: `cursor/mercava-page-urls-7166`
- B: `cursor/mercava-embed-7166`
- C: `cursor/mercava-visualizer-ui-7166`
- D: `cursor/mercava-live-pages-7166`
- E: `cursor/mercava-capture-script-7166`

---

## File Ownership Map

| Task | Create | Modify | Forbidden |
|------|--------|--------|-----------|
| A Page URLs | `tests/fixtures/mercava-page-url.test.ts` | `lib/fixtures/demo-analysis-types.ts`, `lib/fixtures/shabbat-2-analysis.ts`, `lib/fixtures/shabbat-3-analysis.ts`, `tests/fixtures/shabbat-3-analysis.test.ts` | components, scripts, analysis-view, next.config |
| B Embed | `components/mercava-embed.tsx`, `tests/components/mercava-embed.test.tsx` | `app/globals.css` (embed styles only) | fixtures, range-visualizer, scripts |
| C Visualizer UI | none | `components/range-visualizer.tsx`, `tests/components/range-visualizer.test.tsx` | fixtures builders, capture script, analysis-view |
| D Live pages | none | `lib/analysis/analysis-view.ts` + add/extend `tests/analysis/analysis-view-mercava.test.ts` | components, fixtures, scripts |
| E Capture script | none | `scripts/capture-daf-yomi-fixtures.mjs` | app/, lib/, components/ |

---

### Task A: Attach `mercavaUrl` on fixture pages

**Files:**
- Modify: `lib/fixtures/demo-analysis-types.ts`
- Modify: `lib/fixtures/shabbat-2-analysis.ts`
- Modify: `lib/fixtures/shabbat-3-analysis.ts`
- Modify: `tests/fixtures/shabbat-3-analysis.test.ts`
- Create: `tests/fixtures/mercava-page-url.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// tests/fixtures/mercava-page-url.test.ts
import { describe, expect, it } from "vitest";

import { buildShabbat2DemoAnalysis } from "@/lib/fixtures/shabbat-2-analysis";
import { buildShabbat3DemoAnalysis } from "@/lib/fixtures/shabbat-3-analysis";

describe("fixture mercavaUrl", () => {
  it("attaches Mercava metanav URLs for Shabbat 2 pages", () => {
    const pages = buildShabbat2DemoAnalysis().pages;
    expect(pages[0].mercavaUrl).toBe(
      "https://themercava.com/app/books/metanav/2180",
    );
    expect(pages[1].mercavaUrl).toBe(
      "https://themercava.com/app/books/metanav/2184",
    );
  });

  it("attaches Mercava metanav URLs for Shabbat 3 pages", () => {
    const pages = buildShabbat3DemoAnalysis().pages;
    expect(pages.map((page) => page.mercavaUrl)).toEqual([
      "https://themercava.com/app/books/metanav/2184",
      "https://themercava.com/app/books/metanav/2188",
      "https://themercava.com/app/books/metanav/2192",
    ]);
  });
});
```

- [ ] **Step 2: Run failing test**

Run: `npx vitest run tests/fixtures/mercava-page-url.test.ts`
Expected: FAIL (mercavaUrl missing)

- [ ] **Step 3: Extend type and builders**

In `demo-analysis-types.ts` add required:

```ts
mercavaUrl: string;
```

In both `buildVisualizerPages` implementations, import `mercavaPageUrl` from `@/lib/services/browserless` and set:

```ts
mercavaUrl: mercavaPageUrl(dafRef),
```

Update `tests/fixtures/shabbat-3-analysis.test.ts` if it asserts page shape.

- [ ] **Step 4: Pass tests**

Run: `npx vitest run tests/fixtures/mercava-page-url.test.ts tests/fixtures/shabbat-3-analysis.test.ts tests/components/range-visualizer.test.tsx`

- [ ] **Step 5: Commit on `cursor/mercava-page-urls-7166`**

```bash
git commit -m "feat: attach Mercava URLs to fixture visualizer pages"
```

---

### Task B: MercavaEmbed component

**Files:**
- Create: `components/mercava-embed.tsx`
- Create: `tests/components/mercava-embed.test.tsx`
- Modify: `app/globals.css` (append embed styles only)

- [ ] **Step 1: Write failing component tests**

```tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MercavaEmbed } from "@/components/mercava-embed";

describe("MercavaEmbed", () => {
  it("renders an iframe titled for the daf page", () => {
    render(
      <MercavaEmbed
        dafRef="Shabbat 2a"
        mercavaUrl="https://themercava.com/app/books/metanav/2180"
      />,
    );

    const frame = screen.getByTitle(/mercava page for shabbat 2a/i);
    expect(frame).toHaveAttribute(
      "src",
      "https://themercava.com/app/books/metanav/2180",
    );
  });

  it("shows fallback link after iframe error", () => {
    render(
      <MercavaEmbed
        dafRef="Shabbat 2a"
        mercavaUrl="https://themercava.com/app/books/metanav/2180"
      />,
    );

    fireEvent.error(screen.getByTitle(/mercava page for shabbat 2a/i));

    expect(
      screen.getByRole("link", { name: /open shabbat 2a in mercava/i }),
    ).toHaveAttribute("href", "https://themercava.com/app/books/metanav/2180");
  });
});
```

Note: iframes do not always fire `error` in jsdom. Prefer an explicit prop `forceFallback?: boolean` for tests AND an `onError` handler on iframe that sets local state. Test `forceFallback` for deterministic fallback coverage, and still attach `onError`.

- [ ] **Step 2: Implement component**

```tsx
"use client";

import { useState } from "react";

type MercavaEmbedProps = {
  dafRef: string;
  mercavaUrl: string;
  forceFallback?: boolean;
};

export function MercavaEmbed({
  dafRef,
  mercavaUrl,
  forceFallback = false,
}: MercavaEmbedProps) {
  const [failed, setFailed] = useState(false);
  const showFallback = forceFallback || failed;

  if (showFallback) {
    return (
      <p className="mercava-embed-fallback form-note" role="status">
        Mercava embed unavailable.{" "}
        <a href={mercavaUrl} target="_blank" rel="noreferrer">
          Open {dafRef} in Mercava
        </a>
      </p>
    );
  }

  return (
    <div className="mercava-embed">
      <iframe
        className="mercava-embed-frame"
        title={`Mercava page for ${dafRef}`}
        src={mercavaUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
```

Append minimal CSS to `app/globals.css`:

```css
.mercava-embed {
  width: 100%;
  min-height: 28rem;
  border: 1px solid color-mix(in oklab, CanvasText 12%, transparent);
  background: Canvas;
}

.mercava-embed-frame {
  display: block;
  width: 100%;
  min-height: 28rem;
  border: 0;
}

.mercava-embed-fallback {
  margin: 0.75rem 0;
}

.visualizer-marker-strip-label {
  margin: 0.5rem 0 0.25rem;
  font-size: 0.875rem;
  opacity: 0.8;
}
```

- [ ] **Step 3: Pass tests**

Run: `npx vitest run tests/components/mercava-embed.test.tsx`

- [ ] **Step 4: Commit on `cursor/mercava-embed-7166`**

```bash
git commit -m "feat: add Mercava embed with iframe fallback"
```

---

### Task C: Hybrid RangeVisualizer UI

**Files:**
- Modify: `components/range-visualizer.tsx`
- Modify: `tests/components/range-visualizer.test.tsx`

- [ ] **Step 1: Extend visualizer tests**

Add tests that:

1. Render iframe (or MercavaEmbed title) for each page using `mercavaUrl` when present
2. Still render start/end marker labels
3. Show “Open in Mercava” header link
4. Show marker-strip label text matching `/range overlay|marker strip|start\/end markers/i`
5. Update toolbar copy away from “daf-yomi tzuras hadaf”

If `mercavaUrl` is optional during parallel merge, resolve with:

```ts
import { mercavaPageUrl } from "@/lib/services/browserless";

const embedUrl = page.mercavaUrl ?? mercavaPageUrl(page.dafRef);
```

Import `MercavaEmbed` from `@/components/mercava-embed`. If that module is missing in an isolated branch, implement a temporary local iframe with the same title/fallback contract, then integrator prefers shared component — **preferred:** create branch from base that already has docs only; import MercavaEmbed and if typecheck fails until merge, keep a thin inline fallback duplicate matching Task B’s public API (same class names). To avoid duplicate, Task C should depend on importing MercavaEmbed — agent creates stub file ONLY if needed is forbidden. Instead: Task C inlines the iframe markup matching Task B’s titles/classes so merge conflicts are textual but both work; integrator dedupes to MercavaEmbed.

**Simplest parallel rule for C:** Inline iframe + fallback in `range-visualizer.tsx` using the same CSS classes Task B adds. Integrator replaces inline block with `<MercavaEmbed />` after merge if both exist.

- [ ] **Step 2: Update RangeVisualizer layout per page**

For each page article:

1. Header: `h3` dafRef + link “Open in Mercava” (`target=_blank` `rel=noreferrer`)
2. Embed block (iframe or MercavaEmbed)
3. `<p className="visualizer-marker-strip-label">Range overlay (start/end markers)</p>`
4. Existing screenshot frame + markers (unchanged geometry)

Update description copy to Mercava-oriented wording.

Handle empty `imageUrl`: still show embed; marker frame shows form-note “Screenshot unavailable”.

- [ ] **Step 3: Pass tests**

Run: `npx vitest run tests/components/range-visualizer.test.tsx`

- [ ] **Step 4: Commit on `cursor/mercava-visualizer-ui-7166`**

```bash
git commit -m "feat: stack Mercava embed above marker screenshot strip"
```

---

### Task D: Live / shared pages attach mercavaUrl

**Files:**
- Modify: `lib/analysis/analysis-view.ts`
- Create: `tests/analysis/analysis-view-mercava.test.ts`

- [ ] **Step 1: Write unit test with mocked store/storage**

Prefer testing a pure helper extracted in the same file or adjacent:

```ts
// In analysis-view.ts
export function toVisualizerPage(input: {
  dafRef: string;
  imageUrl: string;
  width: number;
  height: number;
  markers?: VisualizerPage["markers"];
}): VisualizerPage {
  return {
    dafRef: input.dafRef,
    imageUrl: input.imageUrl,
    width: input.width,
    height: input.height,
    markers: input.markers ?? [],
    mercavaUrl: mercavaPageUrl(input.dafRef),
  };
}
```

Test:

```ts
expect(
  toVisualizerPage({
    dafRef: "Shabbat 2a",
    imageUrl: "https://signed.example/2a.png",
    width: 1240,
    height: 1280,
  }).mercavaUrl,
).toBe("https://themercava.com/app/books/metanav/2180");
```

Use helper inside `loadSharedResultView` page push.

If `VisualizerPage` does not yet require `mercavaUrl` on this branch, add it in the helper return and cast carefully — prefer importing type and including field; TypeScript may error until Task A merges (acceptable on branch; fix on merge).

- [ ] **Step 2: Implement helper + wire**

Import `mercavaPageUrl` from `@/lib/services/browserless`.

- [ ] **Step 3: Pass tests**

Run: `npx vitest run tests/analysis/analysis-view-mercava.test.ts`

- [ ] **Step 4: Commit on `cursor/mercava-live-pages-7166`**

```bash
git commit -m "feat: attach Mercava URLs on live visualizer pages"
```

---

### Task E: Replace PDF fixture capture with Mercava/Browserless

**Files:**
- Modify: `scripts/capture-daf-yomi-fixtures.mjs`

- [ ] **Step 1: Rewrite script**

Requirements:

- Remove all `daf-yomi.com` / PDF / `qlmanage` usage
- Use Browserless screenshot API like `lib/services/browserless.ts` (duplicate minimal JS logic in the script; do not import TS)
- Pages:

```js
const pages = [
  { dafRef: "shabbat-2a", label: "Shabbat 2a", metanavId: 2180 },
  { dafRef: "shabbat-2b", label: "Shabbat 2b", metanavId: 2184 },
  { dafRef: "shabbat-3a", label: "Shabbat 3a", metanavId: 2188 },
  { dafRef: "shabbat-3b", label: "Shabbat 3b", metanavId: 2192 },
];
```

- Require `BROWSERLESS_API_TOKEN`; if missing, `console.error` and `process.exit(1)` with message that PDF fallback is not supported
- Write PNGs to `public/fixtures/daf-yomi/${dafRef}.png`
- Viewport 1240x1280
- URL `https://themercava.com/app/books/metanav/${metanavId}`

Do **not** regenerate binary PNGs in this task unless token exists; script change is enough. Document at top of script:

```js
/**
 * Captures Mercava half-pages via Browserless into public/fixtures/daf-yomi.
 * Requires BROWSERLESS_API_TOKEN. Does not use daf-yomi PDFs.
 */
```

- [ ] **Step 2: Smoke without token**

Run: `env -u BROWSERLESS_API_TOKEN node scripts/capture-daf-yomi-fixtures.mjs`
Expected: exit 1, clear error, no PDF URL mentioned

- [ ] **Step 3: Commit on `cursor/mercava-capture-script-7166`**

```bash
git commit -m "chore: capture Mercava fixtures via Browserless instead of PDFs"
```

---

### Task F: Integrator (parent only, sequential)

- Merge A–E into `cursor/mercava-hybrid-visualizer-7166`
- Deduplicate: RangeVisualizer should use `<MercavaEmbed />` if both inline and component exist
- Add CSP `headers` in `next.config.ts` if needed:

```ts
async headers() {
  return [
    {
      source: "/:path*",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "frame-src 'self' https://themercava.com https://www.themercava.com;",
        },
      ],
    },
  ];
},
```

Only add if framing is blocked without it; prefer minimal change. If adding CSP, do not wipe other directives — if no prior CSP, a frame-src-only policy can be overly restrictive in browsers that treat it as full CSP. **Safer:** skip global CSP unless proven necessary; rely on iframe src allowlist via HTTPS Mercava URLs only.

- Ensure `VisualizerPage.mercavaUrl` required everywhere
- Run `npm test`, `npm run typecheck`, `npm run lint`
- Push and update PR
- Provide manual test steps for Shabbat 2 demo

---

## Spec Coverage

| Spec item | Task |
|-----------|------|
| mercavaUrl on pages | A, D |
| Mercava iframe + fallback | B, C |
| Marker strip preserved | C |
| Open in Mercava link | C |
| Live shared pages | D |
| Retire PDF capture | E |
| CSP caution | F |

## Stop Conditions

- Do not call paid Browserless in CI without token
- Do not commit secret tokens
- Do not recalibrate markers unless screenshots change dimensions materially (out of scope unless regen runs)
