# archify-csharp-lua

C# and Lua dependency facts and module diagrams for [Archify](https://github.com/tt-a1i/archify), read from source alone. No .NET SDK, MSBuild, Roslyn, Unity editor or Lua VM is needed, nothing is installed and nothing is sent over the network.

[中文说明](README.zh-CN.md)

- **C#**: SDK-style and legacy `.csproj` projects, Unity (`.asmdef`, `.asmref`, predefined assemblies, local packages) and loose folders. File-level dependencies between types, assemblies and their references, function complexity, and lexical call records.
- **Lua 5.1–5.4 / LuaJIT**: `require` and custom loaders, `class()` hierarchies, globals and exported tables, function complexity and lexical call records. Common in Unity games (xLua / toLua / slua) and OpenResty.

It has two commands:

| Command | Output |
|---|---|
| `facts` | Raw facts in Archify Code Analysis' `raw-facts` format ([schema](schema/raw-facts.schema.json), `schema_version` 1): files, dependencies, functions and calls. For other tools that consume dependency evidence. |
| `diagram` | An Archify **architecture** diagram (JSON IR, `schema_version` 1) of module dependencies: C# assemblies, or Lua folders. Render it with Archify. |

## Use

Node.js 18 or later, no dependencies.

```sh
git clone https://github.com/RudAns/archify-csharp-lua
node archify-csharp-lua/bin/cli.mjs diagram path/to/repo --out deps.architecture.json
node archify-csharp-lua/bin/cli.mjs facts path/to/repo --out facts.json
```

Render the diagram with your Archify installation (the Skill directory your agent uses), or ask your agent to render or refine it:

```sh
node <archify>/bin/archify.mjs render architecture deps.architecture.json
```

Options:

| Option | Meaning |
|---|---|
| `--language csharp\|lua` | Picked automatically when one language has at least 90 % of the sources. |
| `--config file.json` | `include`, `exclude`, `roles`, `csharp.generated`, and the `lua.*` options in [docs/LUA.md](docs/LUA.md). |
| `--out file` | Write to a file instead of stdout. |
| `--no-source` (facts) | Leave out each file's text. Facts include it by default; do not share them for private code. |
| `--max 20` (diagram) | Modules shown, by dependency traffic. |
| `--max-edges 30` (diagram) | Heaviest dependencies shown when the graph is dense. |
| `--depth 1` (diagram, Lua) | Folder depth of a Lua module under `lua.roots`. |
| `--all-edges` (diagram) | Keep indirect dependencies (by default A → C is left out when A → B → C is shown; cycles are kept). |

A Lua project usually needs its search roots and loader names, for example:

```json
{ "lua": { "roots": ["Assets/Lua"], "loaders": ["require", "import"], "classFunctions": ["class"] } }
```

## Examples

Diagrams generated from public projects with default options (`--depth 2` for Kong), rendered with Archify 3.3.5:

- [Jellyfin](examples/jellyfin.architecture.json) (.NET, 44 projects): [HTML](examples/jellyfin.architecture.html)
- [BoatAttack](examples/boatattack.architecture.json) (Unity): [HTML](examples/boatattack.architecture.html)
- [Kong](examples/kong.architecture.json) (Lua): [HTML](examples/kong.architecture.html)

Measurements on these and other public projects (parse errors, time, memory, call binding and spot checks) are in the [benchmark report](https://github.com/RudAns/archify/tree/feat/csharp-adapter/benchmarks/code-analysis-csharp-lua).

## How it works and limits

The scanners are hand-written lexers; analyzed code is never executed. Names are resolved lexically: a type reference or call is bound only when exactly one analyzed candidate matches, and otherwise kept as unresolved with a reason. There is no overload resolution by argument type, type inference beyond simple cases, extension-method or dynamic dispatch, and only the first `#if` branch is read. Overloads declared in an external base class (`MemoryStream`, `MonoBehaviour`) are not visible. Details: [docs/CSHARP.md](docs/CSHARP.md), [docs/LUA.md](docs/LUA.md).

The same adapters run inside Archify Code Analysis on the [`feat/csharp-adapter`](https://github.com/RudAns/archify/tree/feat/csharp-adapter) branch of a fork, which adds the full analysis page (graph, complexity and findings). Background: [tt-a1i/archify#1836](https://github.com/tt-a1i/archify/issues/1836).

## Tests

```sh
npm test
```

## License

MIT. Portions are copied from Archify Code Analysis; see [NOTICE](NOTICE).
