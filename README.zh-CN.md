<div align="center">

# archify-csharp-lua

**为 [Archify](https://github.com/tt-a1i/archify) 生成 C# 和 Lua 的依赖数据与架构图**

只读源码。不需要 .NET SDK、MSBuild、Roslyn、Unity 编辑器或 Lua 虚拟机，不用安装任何东西，也不联网。

[![Node.js](https://img.shields.io/badge/node-%E2%89%A518-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)
[![Archify](https://img.shields.io/badge/archify-3.3.5-0b7285)](https://github.com/tt-a1i/archify)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · 简体中文

<img src="docs/images/jellyfin.png" alt="Jellyfin 的程序集依赖图" width="860">

<sub>Jellyfin 的程序集依赖图：一条命令生成，由 Archify 渲染。</sub>

</div>

---

## 目录

- [功能](#功能)
- [快速开始](#快速开始)
- [命令和选项](#命令和选项)
- [Lua 配置](#lua-配置)
- [示例](#示例)
- [工作原理](#工作原理)
- [相关链接](#相关链接)

## 功能

| | C# | Lua |
|---|---|---|
| **支持的工程** | SDK 风格和老式 `.csproj`、Unity（`.asmdef`、`.asmref`、预定义程序集、本地包）、散文件夹 | Lua 5.1–5.4 和 LuaJIT；Unity 游戏（xLua / toLua / slua）和 OpenResty |
| **依赖** | 文件之间的类型引用、程序集及其引用 | `require` 和自定义加载函数 |
| **结构** | 类、接口、结构体、枚举、record、继承 | `class()` 继承、全局函数和导出表 |
| **函数** | 复杂度和按名字绑定的调用记录 | 复杂度和按名字绑定的调用记录 |

两种输出：

- **`diagram`**：Archify 架构图（JSON），C# 按程序集、Lua 按文件夹显示模块之间的依赖。可以用 Archify 打开，也可以让 Agent 继续修改。
- **`facts`**：Archify 代码分析的 [`raw-facts`](schema/raw-facts.schema.json) 格式（`schema_version` 1），包含文件、依赖、函数和调用，供其他需要依赖数据的工具使用。

## 快速开始

需要 Node.js 18 及以上，没有任何 npm 依赖。

```sh
git clone https://github.com/RudAns/archify-csharp-lua
cd archify-csharp-lua

# 生成模块依赖架构图
node bin/cli.mjs diagram path/to/repo --out deps.architecture.json

# 导出 raw facts，给其他工具用
node bin/cli.mjs facts path/to/repo --out facts.json
```

用你安装的 Archify 渲染（就是 Agent 使用的 Skill 目录）：

```sh
node <archify>/bin/archify.mjs render architecture deps.architecture.json
```

> [!WARNING]
> `facts` 默认包含每个文件的源码文本。分享私有代码的 facts 之前，请加 `--no-source`。

## 命令和选项

```text
node bin/cli.mjs facts   <root> [--language csharp|lua] [--config file] [--out file] [--no-source]
node bin/cli.mjs diagram <root> [--language csharp|lua] [--config file] [--out file]
                                [--max 20] [--max-edges 30] [--depth 1] [--all-edges]
```

| 选项 | 适用命令 | 说明 |
|---|---|---|
| `--language` | 两者 | `csharp` 或 `lua`。某种语言占源码 90% 以上时自动选择。 |
| `--config` | 两者 | JSON 配置文件：`include`、`exclude`、`roles`、`csharp.generated` 和 `lua.*` 选项。 |
| `--out` | 两者 | 写入文件，不输出到终端。 |
| `--no-source` | `facts` | 不包含源码文本。 |
| `--max` | `diagram` | 显示的模块数，按依赖量排序。默认 20。 |
| `--max-edges` | `diagram` | 图太密时保留的依赖数，优先保留最重的。默认 30。 |
| `--depth` | `diagram` | Lua 模块在 `lua.roots` 下的文件夹层级。默认 1。 |
| `--all-edges` | `diagram` | 保留间接依赖。默认在已显示 A → B → C 时省略 A → C；循环依赖始终保留。 |

出错时会在 stderr 输出 JSON 格式的诊断信息，退出码为 2。

## Lua 配置

Lua 项目一般需要指定搜索根目录和加载函数名：

```json
{
  "lua": {
    "roots": ["Assets/Lua"],
    "loaders": ["require", "import"],
    "classFunctions": ["class"]
  }
}
```

全部选项见 [docs/LUA.md](docs/LUA.md)，C# 的细节见 [docs/CSHARP.md](docs/CSHARP.md)（英文）。

## 示例

用公开项目和默认选项生成（Kong 用了 `--depth 2`），由 Archify 3.3.5 渲染。下载 HTML 文件可以打开可交互的图。

<table>
  <tr>
    <th>Jellyfin（.NET，44 个项目）</th>
    <th>BoatAttack（Unity）</th>
    <th>Kong（Lua）</th>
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

这些项目和其他公开项目的解析错误数、耗时、内存、调用绑定率和抽查结果见[测试报告](https://github.com/RudAns/archify/tree/feat/csharp-adapter/benchmarks/code-analysis-csharp-lua)。

## 工作原理

- **手写词法分析器。** 不编译、不执行被分析的代码。
- **按名字解析。** 只有恰好一个候选匹配时，类型引用或调用才会被绑定；否则记为未解析，并写明原因。
- **已知限制。** 不按参数类型选择重载，类型推断很有限，不处理扩展方法和动态分派，`#if` 只读第一个分支。外部基类（如 `MemoryStream`、`MonoBehaviour`）里声明的重载看不到。

## 相关链接

- 同一套适配器也在一个 fork 的 [`feat/csharp-adapter`](https://github.com/RudAns/archify/tree/feat/csharp-adapter) 分支上接入了 Archify 代码分析，可以看到完整的分析页面（依赖图、复杂度和问题列表）。
- 背景和讨论：[tt-a1i/archify#1836](https://github.com/tt-a1i/archify/issues/1836)。

## 开发

```sh
npm test
```

## 许可证

[MIT](LICENSE)。部分代码来自 Archify 代码分析，见 [NOTICE](NOTICE)。
