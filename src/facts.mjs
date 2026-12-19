// Raw facts for one language, in Archify Code Analysis' raw-facts format
// (schema/raw-facts.schema.json, schema_version 1).
import { createHash } from 'node:crypto';
import * as csharp from './csharp/index.mjs';
import * as lua from './lua/index.mjs';
import { fail } from './shared/diagnostics.mjs';

export const ADAPTERS = { csharp, lua };

// Same digest Archify uses: sha256 of the pretty-printed facts without the id itself.
export function snapshotId(facts) {
  const { snapshotId: _, ...repository } = facts.repository;
  return createHash('sha256').update(`${JSON.stringify({ ...facts, repository }, null, 2)}\n`).digest('hex');
}

export function pickLanguage(root, config) {
  const counts = Object.entries(ADAPTERS).map(([name, adapter]) => [name, adapter.fallbackCount(root, config)]);
  const total = counts.reduce((sum, [, n]) => sum + n, 0);
  const [best] = counts.sort((a, b) => b[1] - a[1]);
  if (!total) fail('extract/no-sources', 'No C# or Lua sources were found.', { supportedFixes: ['pass the project root', 'pass --language csharp|lua'] });
  if (best[1] / total < 0.9) fail('extract/adapter-ambiguous', `Both C# and Lua sources were found (${counts.map(([n, c]) => `${n} ${c}`).join(', ')}).`, { supportedFixes: ['pass --language csharp or --language lua'] });
  return best[0];
}

export function extractFacts(root, { language, config }) {
  const name = language || pickLanguage(root, config);
  const adapter = ADAPTERS[name];
  if (!adapter) fail('cli/language-invalid', `Unknown language ${language}; use csharp or lua.`, { subject: { option: '--language' } });
  const facts = adapter.extract(root, config);
  facts.repository.snapshotId = snapshotId(facts);
  return facts;
}

// Drops file contents (sourceText) for sharing; the result is no longer a
// valid raw-facts document because sourceText is required there.
export function withoutSource(facts) {
  return { ...facts, files: facts.files.map(({ sourceText, ...file }) => file) };
}
