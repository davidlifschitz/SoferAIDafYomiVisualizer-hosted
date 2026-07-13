// Captures Mercava daf-yomi fixture pages through Browserless screenshots.
// Requires BROWSERLESS_API_TOKEN; PDF fallback is not supported.
import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const BROWSERLESS_BASE_URL = "https://production-sfo.browserless.io";
const CAPTURE_TIMEOUT_MS = 45_000;
const MAX_RETRIES = 3;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);
const VIEWPORT = {
  width: 1240,
  height: 1280,
};

const pages = [
  { dafRef: "shabbat-2a", metanavId: 2180, label: "Shabbat 2a" },
  { dafRef: "shabbat-2b", metanavId: 2184, label: "Shabbat 2b" },
  { dafRef: "shabbat-3a", metanavId: 2188, label: "Shabbat 3a" },
  { dafRef: "shabbat-3b", metanavId: 2192, label: "Shabbat 3b" },
];

const outDir = path.resolve("public/fixtures/daf-yomi");
const apiToken = process.env.BROWSERLESS_API_TOKEN;

if (!apiToken) {
  console.error(
    "BROWSERLESS_API_TOKEN is required to capture Mercava fixtures via Browserless. PDF fallback is not supported.",
  );
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

function mercavaPageUrl(metanavId) {
  return `https://themercava.com/app/books/metanav/${metanavId}`;
}

function dafLabelSelector(label) {
  const [, dafSide] = label.split(" ");
  return `[data-daf-label*="${dafSide}"], .daf-label:has-text("${dafSide}")`;
}

function retryDelayMs(attempt) {
  return 250 * 2 ** attempt;
}

function isRetryableStatus(status) {
  return RETRYABLE_STATUS_CODES.has(status) || status >= 500;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function capturePage(entry) {
  const url = `${BROWSERLESS_BASE_URL}/screenshot?token=${encodeURIComponent(
    apiToken,
  )}`;
  const body = {
    url: mercavaPageUrl(entry.metanavId),
    viewport: VIEWPORT,
    waitForSelector: {
      selector: dafLabelSelector(entry.label),
      timeout: CAPTURE_TIMEOUT_MS,
    },
    options: {
      type: "png",
      fullPage: false,
    },
    gotoOptions: {
      waitUntil: "networkidle2",
      timeout: CAPTURE_TIMEOUT_MS,
    },
  };

  let lastError;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cache-control": "no-cache",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        if (
          !isRetryableStatus(response.status) ||
          attempt === MAX_RETRIES - 1
        ) {
          throw new Error(
            `Browserless screenshot failed (${response.status}) for ${entry.label}`,
          );
        }
      } else {
        return Buffer.from(await response.arrayBuffer());
      }
    } catch (error) {
      lastError = error;
      if (attempt === MAX_RETRIES - 1) {
        throw error;
      }
    }

    await sleep(retryDelayMs(attempt));
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Browserless screenshot failed for ${entry.label}`);
}

async function savePng(entry, bytes) {
  const outfile = path.join(outDir, `${entry.dafRef}.png`);
  const tmpfile = `${outfile}.tmp`;

  await writeFile(tmpfile, bytes);
  await rename(tmpfile, outfile);
  const { size } = await stat(outfile);
  console.log("saved", outfile, `(${size} bytes)`);
  return size;
}

let captured = 0;

for (const entry of pages) {
  console.log("capturing", mercavaPageUrl(entry.metanavId));
  const bytes = await capturePage(entry);
  await savePng(entry, bytes);
  console.log(`accepted ${entry.label} as ${entry.dafRef}.png`);
  captured += 1;
}

console.log(`captured ${captured}/${pages.length} daf-yomi fixture pages`);