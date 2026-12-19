#!/usr/bin/env node
// archify-csharp-lua: C# and Lua dependency facts for Archify, without a
// compiler, Lua VM or network access. See README.md.
import fs from 'node:fs';
import { loadConfig } from '../src/config.mjs';
import { extractFacts, withoutSource } from '../src/facts.mjs';
import { dependencyDiagram } from '../src/diagram.mjs';
import { DiagnosticError } from '../src/shared/diagnostics.mjs';

const USAGE = `Usage:
  archify-csharp-lua facts <root> [--language csharp|lua] [--config file] [--out facts.json] [--no-source]
  archify-csharp-lua diagram <root> [--language csharp|lua] [--config file] [--out deps.architecture.json] [--max 20] [--max-edges 30] [--depth 1] [--all-edges]

facts    writes raw facts (files, dependencies, functions, calls) in Archify Code
         Analysis' raw-facts format. They include each file's source text unless
         --no-source is given.
diagram  writes an Archify architecture diagram of module dependencies:
         C# files grouped by assembly, Lua files by folder under lua.roots.
         Render it with: npx archify render architecture deps.architecture.json
`;

const args = process.argv.slice(2);
const [command] = args;
const flags = new Set(['--language', '--config', '--out', '--max', '--max-edges', '--depth']);
const value = flag => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
const root = args.slice(1).find((arg, i) => !arg.startsWith('--') && !flags.has(args[i]));
if (!['facts', 'diagram'].includes(command) || !root || args.includes('--help')) {
  process.stderr.write(USAGE);
  process.exit(command === '--help' || args.includes('--help') ? 0 : 2);
}
try {
  const facts = extractFacts(root, { language: value('--language'), config: loadConfig(value('--config')) });
  let output;
  if (command === 'facts') output = args.includes('--no-source') ? withoutSource(facts) : facts;
  else output = dependencyDiagram(facts, { max: Number(value('--max') || 20), depth: Number(value('--depth') || 1), maxEdges: Number(value('--max-edges') || 30), reduce: !args.includes('--all-edges'),
    output: (value('--out') || 'deps.architecture.json').replace(/\\/g, '/').split('/').pop().replace(/\.json$/i, '') + '.html' });
  const json = `${JSON.stringify(output, null, 2)}\n`;
  if (value('--out')) fs.writeFileSync(value('--out'), json); else process.stdout.write(json);
  if (facts.parse_errors?.length) process.stderr.write(`${facts.parse_errors.length} file(s) could not be parsed; see parse_errors in the facts.\n`);
} catch (error) {
  if (!(error instanceof DiagnosticError)) throw error;
  process.stderr.write(`${JSON.stringify({ diagnostics: error.diagnostics }, null, 2)}\n`);
  process.exit(2);
}
