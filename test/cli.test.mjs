import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.mjs';
import { extractFacts, withoutSource } from '../src/facts.mjs';
import { dependencyDiagram } from '../src/diagram.mjs';

const CLI = fileURLToPath(new URL('../bin/cli.mjs', import.meta.url));
function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'acl-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}
const facts = (root, language, config = {}) => extractFacts(root, { language, config: { ...loadConfig(), ...config } });

const DOTNET = {
  'src/Core/Core.csproj': '<Project Sdk="Microsoft.NET.Sdk" />',
  'src/Core/Clock.cs': 'namespace Core { public class Clock { public static long Now() => 0; } }\n',
  'src/App/App.csproj': '<Project Sdk="Microsoft.NET.Sdk"><ItemGroup><ProjectReference Include="..\\Core\\Core.csproj" /></ItemGroup></Project>',
  'src/App/Main.cs': 'using Core;\nnamespace App { class Main { void Run() { Clock.Now(); Local(); } void Local() { } } }\n',
  'src/Library/Lib.csproj': '<Project ToolsVersion="15.0"><PropertyGroup><AssemblyName>Lib</AssemblyName></PropertyGroup><ItemGroup><Compile Include="Mail\\SmtpInfo.cs" /><Compile Include="Pager{T}.cs" /><Compile Include="A%2AB.cs" /></ItemGroup></Project>',
  'src/Library/Mail/SMTPInfo.cs': 'namespace Lib { class SmtpInfo { } }\n',
  'src/Library/Pager{T}.cs': 'namespace Lib { class Pager<T> { } }\n',
  'src/Library/AxB.cs': 'namespace Lib { class AxB { } }\n',
};

test('C# facts: projects, references, dependencies and calls in raw-facts shape', t => {
  const root = fixture(t, DOTNET);
  const f = facts(root, 'csharp');
  assert.equal(f.schema_version, 1);
  assert.equal(f.repository.language, 'csharp');
  assert.match(f.repository.snapshotId, /^[0-9a-f]{64}$/);
  assert.equal(f.languageScope.layout, 'dotnet');
  const byName = Object.fromEntries(f.languageScope.assemblies.map(a => [a.name, a]));
  assert.deepEqual(byName.App.references, ['Core']);
  // Legacy Compile items: case-insensitive, braces literal, %2A is a literal '*'.
  assert.equal(byName.Lib.files, 2);
  assert.notEqual(f.assemblyOf('src/Library/AxB.cs'), 'Lib');
  assert.ok(f.imports.some(i => i.from === 'src/App/Main.cs' && i.to === 'src/Core/Clock.cs' && i.resolved));
  const bound = f.calls.filter(c => c.file === 'src/App/Main.cs').map(c => c.target?.name);
  assert.deepEqual(bound, ['Now', 'Local']);
  assert.ok(f.files.every(file => typeof file.sourceText === 'string'));
  assert.ok(withoutSource(f).files.every(file => !('sourceText' in file)));
});

test('Unity: Library/ is a cache only in a Unity project; asmdef assemblies', t => {
  const unity = fixture(t, {
    'ProjectSettings/ProjectVersion.txt': 'm_EditorVersion: 2022.3.0f1\n',
    'Library/PackageCache/x/Cached.cs': 'class Cached {}',
    'Assets/Game/Game.asmdef': '{ "name": "Game", "references": ["Fw"] }',
    'Assets/Game/Player.cs': 'class Player { Fw.Timer t; }\n',
    'Assets/Fw/Fw.asmdef': '{ "name": "Fw" }',
    'Assets/Fw/Timer.cs': 'namespace Fw { public class Timer { } }\n',
  });
  const f = facts(unity, 'csharp');
  assert.equal(f.languageScope.layout, 'unity');
  assert.ok(!f.files.some(file => file.path.startsWith('Library/')));
  const d = dependencyDiagram(f);
  assert.deepEqual(d.connections.map(c => [c.from, c.to]), [['Game', 'Fw']]);
  const plain = fixture(t, { 'Library/Util.cs': 'class Util { }\n' });
  assert.equal(facts(plain, 'csharp').files.length, 1);
});

test('Lua facts: requires, globals, classes and calls', t => {
  const root = fixture(t, {
    'lua/fw/functions.lua': 'function class(name, base) end\nfunction handler(obj, fn) end\n',
    'lua/ui/base.lua': 'local Base = class("Base")\nfunction Base:Show() end\nreturn Base\n',
    'lua/ui/shop.lua': 'local Base = require("ui.base")\nlocal Shop = class("Shop", Base)\nfunction Shop:Open() self:Show() handler(self, 1) end\nreturn Shop\n',
    'lua/ui/shop_test.lua': 'function handler() end\n',
  });
  const f = facts(root, 'lua', { lua: { roots: ['lua'] } });
  assert.equal(f.callModel, 'lua-source-lexical-v1');
  assert.equal(f.files.find(file => file.path === 'lua/ui/shop_test.lua').role, 'test');
  assert.ok(f.imports.some(i => i.from === 'lua/ui/shop.lua' && i.to === 'lua/ui/base.lua'));
  const rows = f.calls.filter(c => c.file === 'lua/ui/shop.lua' && c.line === 3).map(c => `${c.target?.file}:${c.target?.name}`);
  assert.deepEqual(rows, ['lua/ui/base.lua:Show', 'lua/fw/functions.lua:handler']);
});

test('diagram: Lua folders, transitive reduction keeps cycles, valid ids', t => {
  const root = fixture(t, {
    'a/x.lua': 'require("b.y")\nrequire("c.z")\n',
    'b/y.lua': 'require("c.z")\n',
    'c/z.lua': 'require("d.w")\n',
    'd/w.lua': 'require("c.z")\n',
  });
  const d = dependencyDiagram(facts(root, 'lua'));
  assert.deepEqual(d.connections.map(c => `${c.from}>${c.to}`).sort(), ['a>b', 'b>c', 'c>d', 'd>c']);
  assert.match(d.meta.subtitle, /1 indirect/);
  assert.ok(d.components.every(c => /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(c.id)));
  assert.deepEqual(d.layout, { mode: 'auto' });
});

test('CLI: facts and diagram commands, language detection and errors', t => {
  const root = fixture(t, DOTNET);
  const out = path.join(root, 'deps.architecture.json');
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  let r = run('diagram', root, '--out', out);
  assert.equal(r.status, 0, r.stderr);
  const d = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(d.meta.output, 'deps.architecture.html');
  r = run('facts', root, '--no-source');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).repository.language, 'csharp');
  const empty = fixture(t, { 'README.md': 'x' });
  r = run('facts', empty);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /extract\/no-sources/);
  assert.equal(run('nope').status, 2);
});

test('C# calls inside a type with an external base class keep the binding and carry an uncertainty marker', t => {
  const root = fixture(t, {
    'Game.csproj': '<Project Sdk="Microsoft.NET.Sdk" />',
    'Player.cs': 'using UnityEngine;\nclass Player : MonoBehaviour { void Update() { Move(1); } void Move(int x) { } }\n',
    'Buffer.cs': 'using System.IO;\nclass Buffer : MemoryStream { }\nclass Packet : Buffer { void Send() { Write(1); } void Write(int b) { } }\n',
    'Plain.cs': 'using System;\nclass Plain : IDisposable { public void Dispose() { Close(); } void Close() { } }\nclass Base { protected void Log() { } }\nclass Child : Base { void Run() { Log(); } }\n',
  });
  const f = facts(root, 'csharp');
  const call = name => {
    const target = f.calls.find(c => c.target?.name === name);
    assert.ok(target, `call to ${name} is bound`);
    return target;
  };
  assert.deepEqual(call('Move').uncertainty, { reason: 'external-base-overloads', base: 'MonoBehaviour' });
  assert.deepEqual(call('Write').uncertainty, { reason: 'external-base-overloads', base: 'MemoryStream' });
  assert.equal(call('Close').uncertainty, undefined, 'IName bases are taken as interfaces');
  assert.equal(call('Log').uncertainty, undefined, 'bases inside the analyzed source are visible');
});
