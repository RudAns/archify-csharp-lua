// Analysis configuration: the defaults Archify Code Analysis uses for the
// settings these adapters read (include/exclude, file roles, csharp.*, lua.*),
// merged with an optional JSON file. Arrays replace defaults; objects merge.
import fs from 'node:fs';
import { fail } from './shared/diagnostics.mjs';

export const DEFAULTS = {
  include: [],
  exclude: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**', '**/vendor/**'],
  roles: {
    test: ['**/test/**', '**/tests/**', '**/__tests__/**', '**/*.test.*', '**/*.spec.*'],
    generated: ['**/generated-*', '**/*.generated.*', '**/vendor/**', '**/vendored/**', '**/third_party/**', '**/third-party/**'],
  },
};

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export function mergeConfig(base, override) {
  const out = structuredClone(base);
  for (const [key, value] of Object.entries(override)) out[key] = plain(value) && plain(out[key]) ? mergeConfig(out[key], value) : structuredClone(value);
  return out;
}

export function loadConfig(file) {
  if (!file) return structuredClone(DEFAULTS);
  if (!fs.existsSync(file)) fail('cli/config-missing', `Config file not found: ${file}`, { subject: { option: '--config' } });
  let custom;
  try { custom = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) {
    fail('cli/config-invalid', `${file} is not valid JSON.`, { subject: { option: '--config' }, evidence: { reason: error.message } });
  }
  if (!plain(custom)) fail('cli/config-invalid', `${file} must contain a JSON object.`, { subject: { option: '--config' } });
  return mergeConfig(DEFAULTS, custom);
}
