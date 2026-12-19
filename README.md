<div align="center">

# archify-csharp-lua

**C# and Lua dependency facts and architecture diagrams for [Archify](https://github.com/tt-a1i/archify)**

Reads source code only. No .NET SDK, MSBuild, Roslyn, Unity editor or Lua VM. Nothing to install, nothing sent over the network.

[![Node.js](https://img.shields.io/badge/node-%E2%89%A518-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)
[![Archify](https://img.shields.io/badge/archify-3.3.5-0b7285)](https://github.com/tt-a1i/archify)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

English · [简体中文](README.zh-CN.md)

<img src="docs/images/jellyfin.png" alt="Assembly dependency diagram of Jellyfin" width="860">

<sub>Jellyfin's assembly dependencies, generated with one command and rendered by Archify.</sub>

</div>

---

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Commands and options](#commands-and-options)
- [Lua configuration](#lua-configuration)
- [Examples](#examples)
- [How it works](#how-it-works)
- [Related](#related)

## Features

| | C# | Lua |
|---|---|---|
| **Projects** | SDK-style and legacy `.csproj`, Unity (`.asmdef`, `.asmref`, predefined assemblies, local packages), loose folders | Lua 5.1–5.4 and LuaJIT; Unity games (xLua / toLua / slua) and OpenResty |
| **Dependencies** | Types between files, assemblies and their references | `require` and custom loader functions |
| **Structure** | Classes, interfaces, structs, enums, records, inheritance | `class()` hierarchies, globals and exported tables |
| **Functions** | Complexity and lexical call records | Complexity and lexical call records |

Two outputs:

- **`diagram`**: an Archify architecture diagram (JSON) of module dependencies, by C# assembly or Lua folder. Open it in Archify, or ask your agent to refine it.
- **`facts`**: raw facts in Archify Code Analysis' [`raw-facts`](schema/raw-facts.schema.json) format (`schema_version` 1): files, dependencies, functions and calls, for any tool that consumes dependency evidence.

## Quick start

Requires Node.js 18 or later. There are no npm dependencies.

```sh
git clone https://github.com/RudAns/archify-csharp-lua
cd archify-csharp-lua

# Architecture diagram of module dependencies
node bin/cli.mjs diagram path/to/repo --out deps.architecture.json

# Raw facts for other tools
node bin/cli.mjs facts path/to/repo --out facts.json
```

Render the diagram with your Archify installation (the Skill folder your agent uses):

```sh
node <archify>/bin/archify.mjs render architecture deps.architecture.json
```

> [!WARNING]
> `facts` includes each file's source text by default. Add `--no-source` before sharing facts from private code.

## Commands and options

```text
node bin/cli.mjs facts   <root> [--language csharp|lua] [--config file] [--out file] [--no-source]
node bin/cli.mjs diagram <root> [--language csharp|lua] [--config file] [--out file]
                                [--max 20] [--max-edges 30] [--depth 1] [--all-edges]
```

| Option | Applies to | Meaning |
|---|---|---|
| `--language` | both | `csharp` or `lua`. Picked automatically when one language has at least 90% of the sources. |
| `--config` | both | JSON file with `include`, `exclude`, `roles`, `csharp.generated` and the `lua.*` options. |
| `--out` | both | Write to a file instead of stdout. |
| `--no-source` | `facts` | Leave out each file's source text. |
| `--max` | `diagram` | Number of modules shown, ranked by dependency traffic. Default 20. |
| `--max-edges` | `diagram` | Number of dependencies kept when the graph is dense, heaviest first. Default 30. |
| `--depth` | `diagram` | Folder depth of a Lua module under `lua.roots`. Default 1. |
| `--all-edges` | `diagram` | Keep indirect dependencies. By default A → C is left out when A → B → C is shown; cycles are always kept. |

Errors are written to stderr as JSON diagnostics, and the exit code is 2.

## Lua configuration

A Lua project usually needs its search roots and loader function names:

```json
{
  "lua": {
    "roots": ["Assets/Lua"],
    "loaders": ["require", "import"],
    "classFunctions": ["class"]
  }
}
```

All options are described in [docs/LUA.md](docs/LUA.md). C# details are in [docs/CSHARP.md](docs/CSHARP.md).

## Examples

Generated from public projects with default options (`--depth 2` for Kong) and rendered with Archify 3.3.5. Download an HTML file to open the interactive diagram.

<table>
  <tr>
    <th>Jellyfin (.NET, 44 projects)</th>
    <th>BoatAttack (Unity)</th>
    <th>Kong (Lua)</th>
  </tr>
  <tr>
    <td><img src="docs/images/jellyfin.png" alt="Jellyfin" width="280"></td>
    <td><img src="docs/images/boatattack.png" alt="BoatAttack" width="280"></td>
    <td><img src="docs/images/kong.png" alt="Kong" width="280"></td>
  </tr>
  <tr>
    <td><a href="examples/jellyfin.architecture.json">JSON</a> · <a href="examples/jellyfin.architecture.html">HTML</a></td>
    <td><a href="examples/boatattack.architecture.json">JSON</a> · <a href="examples/boatattack.architecture.html">HTML</a></td>
    <td><a href="examples/kong.architecture.json">JSON</a> · <a href="examples/kong.architecture.html">HTML</a></td>
  </tr>
</table>

Parse errors, time, memory, call binding and spot checks on these and other public projects are in the [benchmark report](https://github.com/RudAns/archify/tree/feat/csharp-adapter/benchmarks/code-analysis-csharp-lua).

## How it works

- **Hand-written lexers.** Analyzed code is never compiled or executed.
- **Lexical name resolution.** A type reference or call is bound only when exactly one analyzed candidate matches. Otherwise it is kept as unresolved, with a reason.
- **Known limits.** No overload resolution by argument type, little type inference, no extension-method or dynamic dispatch, and only the first `#if` branch is read. Overloads declared in an external base class (such as `MemoryStream` or `MonoBehaviour`) are not visible.

## Related

- The same adapters run inside Archify Code Analysis on the [`feat/csharp-adapter`](https://github.com/RudAns/archify/tree/feat/csharp-adapter) branch of a fork, which adds the full analysis page (graph, complexity and findings).
- Background and discussion: [tt-a1i/archify#1836](https://github.com/tt-a1i/archify/issues/1836).

## Development

```sh
npm test
```

## License

[MIT](LICENSE). Portions are copied from Archify Code Analysis; see [NOTICE](NOTICE).
