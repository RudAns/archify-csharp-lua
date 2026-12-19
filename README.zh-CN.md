<div align="center">

# archify-csharp-lua

**只读源码，为 [Archify](https://github.com/tt-a1i/archify) 生成 C# 和 Lua 的依赖数据与模块依赖图。**

不需要 .NET SDK、MSBuild、Roslyn、Unity 编辑器或 Lua 虚拟机；不用安装任何东西，也不联网。

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js ≥ 18](https://img.shields.io/badge/node-%E2%89%A5%2018-339933.svg?logo=node.js&logoColor=white)](package.json)
[![Dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![Archify 3.3.5](https://img.shields.io/badge/archify-3.3.5-7c3aed.svg)](https://github.com/tt-a1i/archify)

[English](README.md) · **简体中文**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/boatattack-dark.svg">
  <img alt="Unity 官方示例 BoatAttack 的程序集依赖图，由 archify-csharp-lua 生成、Archify 渲染" src="docs/images/boatattack-light.svg" width="760">
</picture>

<sub>Unity 官方示例 <a href="https://github.com/Unity-Technologies/BoatAttack">BoatAttack</a>：各程序集，以及它们之间的文件级依赖数量。</sub>

</div>

---

## 目录

- [能分析什么](#能分析什么)
- [快速上手](#快速上手)
- [命令](#命令)
- [选项](#选项)
- [配置 Lua 项目](#配置-lua-项目)
- [示例](#示例)
- [基准测试](#基准测试)
- [原理与限制](#原理与限制)
- [开发](#开发)
- [许可证](#许可证)

## 能分析什么

| | 支持的项目 | 输出内容 |
|---|---|---|
| **C#** | SDK 风格和老式 `.csproj` · Unity（`.asmdef`、`.asmref`、预定义程序集、本地包）· 散文件夹 | 类型之间的文件级依赖、程序集及其引用、函数复杂度、按名字绑定的调用记录 |
| **Lua** 5.1–5.4 / LuaJIT | `require` 和自定义加载函数 · `class()` 继承 · 全局函数和导出表 | 文件依赖、函数复杂度、按名字绑定的调用记录 |

适用于 .NET 桌面和服务端项目、Unity 游戏、Unity + Lua 客户端（xLua / toLua / slua），以及 OpenResty 服务。

## 快速上手

需要 **Node.js 18 及以上**，没有其他依赖要装。

```sh
git clone https://github.com/RudAns/archify-csharp-lua

# 1. 生成模块依赖图（Archify 架构图 JSON IR）
node archify-csharp-lua/bin/cli.mjs diagram path/to/repo --out deps.architecture.json

# 2. 用你安装的 Archify 渲染（就是 Agent 使用的 Skill 目录）
node <archify>/bin/archify.mjs render architecture deps.architecture.json

# 导出原始数据，供其他工具使用
node archify-csharp-lua/bin/cli.mjs facts path/to/repo --out facts.json
```

也可以把 `deps.architecture.json` 直接交给 Agent，让它渲染或调整这张图。

## 命令

| 命令 | 输出 |
|---|---|
| `diagram` | Archify **架构图**（JSON IR，`schema_version` 1）：C# 按程序集、Lua 按文件夹，显示模块之间的依赖。 |
| `facts` | Archify 代码分析的 `raw-facts` 格式（[schema](schema/raw-facts.schema.json)，`schema_version` 1）：文件、依赖、函数和调用，供需要依赖数据的工具使用。 |

> [!WARNING]
> `facts` 默认包含每个文件的源码文本。分析私有代码时请加 `--no-source`，也不要把输出外传。

## 选项

| 选项 | 适用于 | 说明 |
|---|---|---|
| `--language csharp\|lua` | 两者 | 某种语言占源码 90% 以上时会自动选择。 |
| `--config file.json` | 两者 | `include`、`exclude`、`roles`、`csharp.generated`，以及下面的 `lua.*` 选项。 |
| `--out file` | 两者 | 写入文件，而不是输出到终端。 |
| `--no-source` | `facts` | 不包含源码文本。 |
| `--max 20` | `diagram` | 按依赖量显示的模块数量上限。 |
| `--max-edges 30` | `diagram` | 依赖很密时，只显示最重的若干条。 |
| `--depth 1` | `diagram`，Lua | Lua 模块按 `lua.roots` 下的第几层文件夹划分。 |
| `--all-edges` | `diagram` | 保留间接依赖。默认在已有 A → B → C 时省略 A → C；循环依赖始终保留。 |

## 配置 Lua 项目

C# 项目用默认配置即可。Lua 项目一般需要指定搜索根目录和加载函数名：

```json
{
  "lua": {
    "roots": ["Assets/Lua"],
    "loaders": ["require", "import"],
    "classFunctions": ["class"]
  }
}
```

<details>
<summary>全部 <code>lua.*</code> 选项</summary>

| 键 | 说明 |
|---|---|
| `roots` | 搜索根目录，顺序和项目的 `package.path` 或加载器一致。 |
| `loaders` | 按名字加载模块的函数，比如项目自己封装的 `require`。 |
| `classFunctions` | 类辅助函数，比如 `class("名字", 基类)`，这样能沿基类链找到方法。 |
| `factories` | 服务定位函数，比如 `GetProxy(某个类)`，这样 `GetProxy(X):方法()` 能绑定到 `X`。 |
| `prefer` | 同一个全局名在多处定义时，以匹配这些路径的文件为准。 |
| `generated` | 生成文件的路径：会统计，但不进入全局索引。 |
| `extensions` | 源码扩展名，默认 `.lua`、`.lua.txt` 和 `.lua.bytes`。 |

绑定规则详见 [docs/LUA.md](docs/LUA.md)。

</details>

## 示例

以下由公开项目在默认选项下生成（Kong 用了 `--depth 2`），用 Archify 3.3.5 渲染：

<details open>
<summary><b>Jellyfin · .NET，44 个项目</b></summary>
<br>

<a href="examples/jellyfin.architecture.html"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/jellyfin-dark.svg">
  <img alt="Jellyfin 程序集依赖图" src="docs/images/jellyfin-light.svg">
</picture></a>

[JSON IR](examples/jellyfin.architecture.json) · [HTML](examples/jellyfin.architecture.html)

</details>

<details>
<summary><b>Kong · Lua（OpenResty）</b></summary>
<br>

<a href="examples/kong.architecture.html"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/kong-dark.svg">
  <img alt="Kong 的 Lua 模块依赖图" src="docs/images/kong-light.svg">
</picture></a>

[JSON IR](examples/kong.architecture.json) · [HTML](examples/kong.architecture.html)

</details>

<details>
<summary><b>BoatAttack · Unity（即页首那张）</b></summary>
<br>

<a href="examples/boatattack.architecture.html"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/boatattack-dark.svg">
  <img alt="BoatAttack 程序集依赖图" src="docs/images/boatattack-light.svg">
</picture></a>

[JSON IR](examples/boatattack.architecture.json) · [HTML](examples/boatattack.architecture.html)

</details>

## 基准测试

默认配置，Linux 容器，4 个 vCPU，Node 22：

| 项目 | 语言 | 文件数 | 解析错误 | 耗时 |
|---|---|---:|---:|---:|
| [MaterialDesignInXamlToolkit](https://github.com/MaterialDesignInXAML/MaterialDesignInXamlToolkit) | C#（WPF） | 776 | 0 | 1.5 秒 |
| [Jellyfin](https://github.com/jellyfin/jellyfin) | C#（.NET） | 2,295 | 0 | 7.8 秒 |
| [BoatAttack](https://github.com/Unity-Technologies/BoatAttack) | C#（Unity） | 89 | 0 | 0.5 秒 |
| [tolua](https://github.com/topameng/tolua) | C# + Lua | 127 + 109 | 0 | 0.8 秒 + 0.6 秒 |
| [Kong](https://github.com/Kong/kong) | Lua | 1,310 | 0 | 3.5 秒 |

每一条已绑定的调用都和调用处的函数名重新核对过，没有不一致；另外还随机抽样人工检查过。内存、调用绑定率和复现方法见[基准报告](https://github.com/RudAns/archify/tree/feat/csharp-adapter/benchmarks/code-analysis-csharp-lua)。

## 原理与限制

扫描器是手写的词法分析器，不会执行被分析的代码。

- **按名字绑定。** 只有当项目里恰好有一个候选时，类型引用或调用才会被绑定；否则记为“未解析”并写明原因，不做猜测。
- **不支持的部分。** 按参数类型选择重载、复杂的类型推断、扩展方法和动态分派。`#if` 只读第一个分支。
- **外部基类。** 外部基类（如 `MemoryStream`、`MonoBehaviour`）里声明的重载看不到。

详见 [docs/CSHARP.md](docs/CSHARP.md) · [docs/LUA.md](docs/LUA.md)

> [!TIP]
> 同样的适配器也在 fork 的 [`feat/csharp-adapter`](https://github.com/RudAns/archify/tree/feat/csharp-adapter) 分支里接入了完整的 Archify 代码分析页面，包括依赖星图、复杂度和发现列表。背景见 [tt-a1i/archify#1836](https://github.com/tt-a1i/archify/issues/1836)。

## 开发

```sh
npm test
```

## 许可证

[MIT](LICENSE)。部分代码复制自 Archify Code Analysis，见 [NOTICE](NOTICE)。
