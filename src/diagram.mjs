// Module dependency diagram as Archify architecture JSON IR (schema_version 1):
// C# files grouped by assembly (.csproj / .asmdef / Unity predefined
// assemblies), Lua files grouped by folder. Edges count resolved file-level
// dependencies between modules. Render with `archify render architecture`.
const MODULE_ID = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

export function moduleOfLua(file, roots, depth) {
  const root = [...roots].sort((a, b) => b.length - a.length).find(r => r && file.startsWith(`${r}/`));
  const rest = (root ? file.slice(root.length + 1) : file).split('/');
  rest.pop();
  const folder = rest.slice(0, depth).join('/');
  return folder ? (root ? `${root}/${folder}` : folder) : (root || '(root)');
}

export function dependencyDiagram(facts, { max = 20, depth = 1, title, output = 'deps.architecture.html', reduce = true, maxEdges = 30 } = {}) {
  const language = facts.repository.language;
  const roots = (facts.languageScope?.roots || []).map(r => r.replace(/\\/g, '/').replace(/\/+$/, ''));
  const product = new Set(facts.files.filter(f => f.role === 'source').map(f => f.path));
  const moduleOf = language === 'csharp'
    ? file => (typeof facts.assemblyOf === 'function' && facts.assemblyOf(file)) || '(no project)'
    : file => moduleOfLua(file, roots, depth);
  const files = new Map(), edges = new Map();
  for (const file of product) { const m = moduleOf(file); files.set(m, (files.get(m) || 0) + 1); }
  for (const load of facts.imports) {
    if (!load.resolved || !product.has(load.from) || !product.has(load.to)) continue;
    const from = moduleOf(load.from), to = moduleOf(load.to);
    if (from === to) continue;
    const key = `${from}\0${to}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  // Keep the modules with the most dependency traffic (then the most files).
  const traffic = new Map([...files.keys()].map(m => [m, 0]));
  for (const [key, count] of edges) for (const m of key.split('\0')) traffic.set(m, traffic.get(m) + count);
  const kept = [...files.keys()].sort((a, b) => traffic.get(b) - traffic.get(a) || files.get(b) - files.get(a) || a.localeCompare(b)).slice(0, max);
  const keptSet = new Set(kept);
  const ids = new Map(), used = new Set();
  for (const name of kept) {
    let id = name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^[^a-zA-Z]+/, '').replace(/-+$/, '') || 'module';
    if (!MODULE_ID.test(id)) id = `m-${id}`;
    let unique = id, n = 2;
    while (used.has(unique.toLowerCase())) unique = `${id}-${n++}`;
    used.add(unique.toLowerCase());
    ids.set(name, unique);
  }
  const components = kept.map(name => ({
    id: ids.get(name), type: 'backend', label: name.split('/').pop() || name,
    sublabel: `${files.get(name)} ${files.get(name) === 1 ? 'file' : 'files'}`,
    ...(name.includes('/') ? { explanation: name } : {}),
  }));
  let shown = [...edges].filter(([key]) => key.split('\0').every(m => keptSet.has(m)));
  // Transitive reduction: A -> C is left out when A -> B -> C already shows
  // that A depends on C, which keeps large graphs readable.
  // Computed on strongly connected components, so cycles stay visible.
  const drop = reduce ? redundantEdges(shown.map(([key]) => key)) : new Set();
  const omitted = drop.size;
  shown = shown.filter(([key]) => !drop.has(key));
  // Dense graphs (one big cycle) keep only their heaviest dependencies.
  const light = Math.max(0, shown.length - maxEdges);
  shown = shown.sort((a, b) => b[1] - a[1]).slice(0, maxEdges);
  const connections = shown
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => { const [from, to] = key.split('\0'); return { id: `${ids.get(from)}--${ids.get(to)}`, from: ids.get(from), to: ids.get(to), label: `${count}` }; });
  const hidden = files.size - kept.length;
  return {
    schema_version: 1,
    diagram_type: 'architecture',
    meta: {
      title: title || `${language === 'csharp' ? 'C# assembly' : 'Lua module'} dependencies${hidden > 0 ? ` (top ${kept.length} of ${files.size})` : ''}`,
      output,
      ...(omitted || light ? { subtitle: [omitted ? `${omitted} indirect dependencies omitted (A → C when A → B → C is shown)` : '', light ? `${light} lightest dependencies omitted` : ''].filter(Boolean).join('; ') } : {}),
    },
    layout: { mode: 'auto' },
    components,
    connections,
  };
}

// Edges between different strongly connected components that a longer path
// in the component graph already implies. Edges inside a cycle are kept.
function redundantEdges(keys) {
  const pairs = keys.map(key => key.split('\0'));
  const nodes = [...new Set(pairs.flat())];
  const out = new Map(nodes.map(n => [n, []]));
  for (const [a, b] of pairs) out.get(a).push(b);
  // Tarjan's algorithm.
  const index = new Map(), low = new Map(), comp = new Map(), stack = [], onStack = new Set();
  let counter = 0, comps = 0;
  const visit = v => {
    index.set(v, counter); low.set(v, counter); counter += 1; stack.push(v); onStack.add(v);
    for (const w of out.get(v)) {
      if (!index.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (onStack.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
    }
    if (low.get(v) === index.get(v)) { let w; do { w = stack.pop(); onStack.delete(w); comp.set(w, comps); } while (w !== v); comps += 1; }
  };
  for (const n of nodes) if (!index.has(n)) visit(n);
  const dag = new Map();
  for (const [a, b] of pairs) { const x = comp.get(a), y = comp.get(b); if (x !== y) { if (!dag.has(x)) dag.set(x, new Set()); dag.get(x).add(y); } }
  const reachesWithout = (from, to) => {
    const seen = new Set(), queue = [...(dag.get(from) || [])].filter(n => n !== to);
    while (queue.length) { const n = queue.shift(); if (n === to) return true; if (seen.has(n)) continue; seen.add(n); queue.push(...(dag.get(n) || [])); }
    return false;
  };
  const drop = new Set();
  for (const key of keys) { const [a, b] = key.split('\0'); const x = comp.get(a), y = comp.get(b); if (x !== y && reachesWithout(x, y)) drop.add(key); }
  return drop;
}
