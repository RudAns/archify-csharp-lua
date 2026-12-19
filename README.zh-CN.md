# archify-csharp-lua

只读源码，为 [Archify](https://github.com/tt-a1i/archify) 生成 C# 和 Lua 的依赖数据与模块依赖图。不需要 .NET SDK、MSBuild、Roslyn、Unity 编辑器或 Lua 虚拟机，不安装任何东西，也不联网。

[English](README.md)

- **C#**：支持 SDK 风格和老式 `.csproj`、Unity（`.asmdef`、`.asmref`、预定义程序集、本地包）以及散文件夹。输出类型之间的文件级依赖、程序集及其引用、函数复杂度和按名字绑定的调用记录。
- **Lua 5.1–5.4 / LuaJIT**：支持 `require` 和自定义加载函数、`class()` 继承、全局函数和导出表，输出函数复杂度和调用记录。适用于 Unity 游戏（xLua / toLua / slua）和 OpenResty。

两个命令：

| 命令 | 输出 |
|---|---|
| `facts` | Archify 代码分析的 `raw-facts` 格式（[schema](schema/raw-facts.schema.json)）：文件、依赖、函数和调用，供其他工具使用。 |
| `diagram` | Archify **架构图**（JSON IR）：C# 按程序集、Lua 按文件夹显示模块之间的依赖，用 Archify 渲染。 |

## 使用

需要 Node.js 18 及以上，没有其他依赖。

```sh
git clone https://github.com/RudAns/archify-csharp-lua
node archify-csharp-lua/bin/cli.mjs diagram path/to/repo --out deps.architecture.json
node archify-csharp-lua/bin/cli.mjs facts path/to/repo --out facts.json
```

用你安装的 Archify 渲染（就是 Agent 使用的 Skill 目录），也可以直接让 Agent 渲染或修改这张图：

```sh
node <archify>/bin/archify.mjs render architecture deps.architecture.json
```

常用选项见英文说明的选项表。Lua 项目一般需要指定搜索根目录和加载函数名，例如：

```json
{ "lua": { "roots": ["Assets/Lua"], "loaders": ["require", "import"], "classFunctions": ["class"] } }
```

注意：`facts` 默认包含每个文件的源码文本，私有代码请加 `--no-source` 或不要外传。

## 原理和限制

扫描器是手写的词法分析器，不会执行被分析的代码。名字只按文本匹配：只有当项目里恰好有一个候选时才绑定，否则记为"未解析"并写明原因。不按参数类型选重载、只做简单的类型推断、不处理扩展方法和动态分派，`#if` 只读第一个分支；外部基类（如 `MemoryStream`、`MonoBehaviour`）里的重载看不到。详见 [docs/CSHARP.md](docs/CSHARP.md) 和 [docs/LUA.md](docs/LUA.md)。

同样的适配器也在 fork 的 [`feat/csharp-adapter`](https://github.com/RudAns/archify/tree/feat/csharp-adapter) 分支里接入了完整的 Archify 代码分析页面（依赖图、复杂度和发现列表）。背景：[tt-a1i/archify#1836](https://github.com/tt-a1i/archify/issues/1836)。

## 许可证

MIT。部分代码复制自 Archify Code Analysis，见 [NOTICE](NOTICE)。
