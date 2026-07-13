import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envLocalPath = resolve(process.cwd(), '.env.local');

function parseEnvLine(line) {
  const trimmed = line.trim();

  if (!trimmed || trimmed.startsWith('#')) {
    return null;
  }

  const equalsIndex = trimmed.indexOf('=');

  if (equalsIndex === -1) {
    return null;
  }

  const key = trimmed.slice(0, equalsIndex).trim();
  let value = trimmed.slice(equalsIndex + 1).trim();

  if (!key) {
    return null;
  }

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  return { key, value };
}

function loadEnvLocal() {
  if (!existsSync(envLocalPath)) {
    return;
  }

  const lines = readFileSync(envLocalPath, 'utf8').split(/\r?\n/);

  for (const line of lines) {
    const parsed = parseEnvLine(line);

    if (!parsed || Object.prototype.hasOwnProperty.call(process.env, parsed.key)) {
      continue;
    }

    process.env[parsed.key] = parsed.value;
  }
}

const requirements = [
  ['NEXT_PUBLIC_SUPABASE_URL'],
  ['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'],
  ['SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
  ['NEXT_PUBLIC_TURNSTILE_SITE_KEY'],
  ['TURNSTILE_SECRET_KEY'],
  ['SOFER_API_KEY'],
  ['BROWSERLESS_API_TOKEN'],
  ['STRIPE_RESTRICTED_KEY'],
  ['STRIPE_WEBHOOK_SECRET'],
  ['STRIPE_PRICE_PACK_5'],
  ['STRIPE_PRICE_PACK_20'],
  ['STRIPE_PRICE_SUB_10'],
  ['NEXT_PUBLIC_APP_URL'],
];

function hasValue(key) {
  return typeof process.env[key] === 'string' && process.env[key].trim().length > 0;
}

loadEnvLocal();

let missing = 0;

for (const aliases of requirements) {
  const ok = aliases.some(hasValue);
  const name = aliases.join(' or ');

  console.log(`${ok ? '✅' : '❌'} ${name}`);

  if (!ok) {
    missing += 1;
  }
}

process.exitCode = missing === 0 ? 0 : 1;
