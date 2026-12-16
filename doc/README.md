# SVG CLI 插件架构与验收

[运行方式](#运行方式) · [扩展点清单](#扩展点清单) · [模块依赖](#模块依赖) · [插件装配](#插件装配) · [验收记录](#验收记录) · [关联材料](#关联材料)

本文对照 `final` 与 [5b78b2e](https://github.com/Wuyh11/lab2-cli-plugin/commit/5b78b2ed2f28ee84c373eb46c57117452d799b45)。后者已包含 `box`、`stats`、`dir`。树标签插件、度量报告和最终 `p2` 验收尚未完成。[原版 Lab1 说明](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/doc/README.md) 保留在冻结基线。

## 运行方式

在根目录使用 Node.js ≥ 20.6，先执行 `npm ci`、`npm run check`、`npm run build`。分别用 `npm run cli` 和 `npm run cli -- --config plugins.config.json` 启动。两者均可输入以下命令。

```text
dir
init 800 600
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
set n1 label "已开始"
undo
tree
stats
```

`dir` 在初始化之前即可运行。一次 `undo` 只撤销标题，矩形仍为 `#f5a623`。`stats` 的结果是 `rect: 1  text: 1  (total 2, containers 1)`，容器 `n1` 本身不计为叶子。退出交互模式用 Ctrl+D。

## 扩展点清单

[PluginModule](../src/kernel/extension-points/PluginModule.ts) 的 `activate` 接收 [PluginContext](../src/kernel/extension-points/PluginContext.ts)。四种注册方法在装配阶段暂存贡献。下表的禁用行为均以保留两个内置插件为前提。链接指向实际定义或调用文件。

| 接口与注册方法 | 职责和内核调用位置 | 已有实现 | 禁用可选项后 | 失败表现 |
|---|---|---|---|---|
| [ShapeProvider](../src/kernel/extension-points/ShapeProvider.ts) · `registerShape` | [CreateOperation.execute](../src/kernel/application/operations/CreateOperation.ts) → [ShapeRegistry.create / formatCreated](../src/kernel/registries/ShapeRegistry.ts)。[SvgCodec.decodeShape](../src/kernel/infrastructure/SvgCodec.ts) 经 `resolveForDecode` 查找 `deserialize` 或 `createEmpty` | [StandardShapeProvider](../plugins/builtin-shapes/StandardShapeProvider.ts) 支持 rect、circle、ellipse、line、text、g。[BoxShapeProvider](../plugins/shape-box/BoxShapeProvider.ts) 将 box 映射到 `g` 和 `data-kind="box"` | 创建 box 失败。读入带未知标记的 g 时按普通分组处理 | `error: unknown shape type: box (is the plugin loaded?)`。已启用 box 但必要部件残缺时拒读整份文件 |
| [Command](../src/kernel/extension-points/Command.ts) · `registerCommand` | [CommandDispatcher.dispatch](../src/kernel/cli/CommandDispatcher.ts) 分词，调用 [CommandRegistry.get](../src/kernel/registries/CommandRegistry.ts)，按 `requiresDocument` 检查后调用 `execute(args, context)` | [BuiltinCommandsPlugin.activate](../plugins/builtin-commands/BuiltinCommandsPlugin.ts) 注册 19 条命令。[stats](../plugins/command-stats/index.ts) 需要文档，[dir](../plugins/command-dir/index.ts) 可直接使用 | `help` 随已注册命令变化，内置编辑操作仍可用 | `error: unknown command: stats` 或 `error: unknown command: dir`。未建文档调用已加载的 stats 返回 `error: no document. use 'init' or 'read' first` |
| [TreeDecorator](../src/kernel/extension-points/TreeDecorator.ts) · `registerTreeDecorator` | [DocumentFormatter.tree / decoratedShapeLine](../src/kernel/application/DocumentFormatter.ts) 调用 [TreeDecoratorRegistry.decorateRoot / decorateShape](../src/kernel/registries/TreeDecoratorRegistry.ts)。[Editor.notify](../src/kernel/application/Editor.ts) 通过 `notify` 分发 `onDocumentEvent` | [测试中的 test-star 和 test-tag](../tests/microkernel.test.ts) 已验证注册顺序与事件。正式的两种标签尚未接入 | 无行尾标签、无额外空格。指定 ID 的 `tree` 从该形状开始 | 空名称报 `invalid tree decorator name`，同名报 `error: duplicate registration: decorators/<name>`。空白标签直接忽略，回调异常由分发器报告 |
| [AttributeHandler](../src/kernel/extension-points/AttributeHandler.ts) · `registerAttributeHandler` | [SetOperation.execute](../src/kernel/application/operations/SetOperation.ts) → [AttributeHandlerRegistry.resolve](../src/kernel/registries/AttributeHandlerRegistry.ts) 调用 `handles(id, attr, context)`，命中后调用 `apply(id, attr, value, context)` | [box 入口](../plugins/shape-box/index.ts) 注册 [BoxAttributeHandler](../plugins/shape-box/BoxAttributeHandler.ts) 的 `box-fill` 与 `box-label`，分别修改矩形和文本 | 无处理器命中时走 `Shape.set` 的原属性规则 | 普通矩形设置 label 返回 `error: unknown attribute: label`。最高优先级并列报 `ambiguous attribute handler conflict`。命中后异常终止事务 |

### 一次修改如何进入历史

`set n1 label "已开始"` 经 [Editor.set / execute](../src/kernel/application/Editor.ts) 进入 [CommandHistory.execute](../src/kernel/application/CommandHistory.ts)。操作在文档副本上查找目标，匹配时只能读取上下文。处理器通过 `BoxShape.setLabel` 修改子文本。成功后保存前后快照、压入一条撤销记录并清空重做栈。若 `apply` 中途抛错，工作副本被丢弃，历史栈保留，不能再尝试默认写入。此保证只覆盖文档内修改，不能撤销外部 I/O，也不覆盖提交之后的事件通知。

`Editor.notify` 对 init、read、save、canvas、edit、undo、redo 分发快照。注册表按注册顺序收集非空标签，`DocumentFormatter` 用单个空格拼接。图形序列化则经 `SvgCodec.encodeShape` 调用 `shape.getSerializationAttributes()`。禁止拆分必要部件与禁止解组的约束在 [BoxShape](../plugins/shape-box/BoxShape.ts) 上，分别由 `validateChildRemoval`、`canUngroup` 实现。

## 模块依赖

箭头指向被依赖方。下列简图可直接在 GitHub 阅读，完整 PlantUML 源文件保存在同目录的 `diagrams/` 中。使用 `java -jar plantuml.jar -tsvg doc/diagrams/*.puml` 可离线渲染，两图均指定 Smetana 布局。

### 重构前 · [phase1-deps.puml](diagrams/phase1-deps.puml)

```mermaid
flowchart TD
  M["main.ts"] --> C["cli / CommandDispatcher"]
  M --> A["application / Editor 与具体命令"]
  M --> I["infrastructure / LocalDocumentStore 与 SvgCodec"]
  C --> A
  A --> P["application/ports / DocumentStore"]
  I -. 实现 .-> P
  A --> D["domain / SvgDocument、ShapeFactory 与具体图形"]
  I --> D
  P --> D
```

<details>
<summary>展开完整 PlantUML 图 · phase1-deps.puml</summary>

```plantuml
@startuml
!pragma layout smetana
skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam defaultFontName SansSerif
skinparam defaultFontSize 14
skinparam ArrowColor #405B78
skinparam ArrowFontColor #334E68
skinparam rectangle {
  BorderColor #446B92
  BackgroundColor #EEF6FF
  FontColor #132F49
  RoundCorner 12
}
skinparam nodesep 35
skinparam ranksep 38
title Phase 1  /  SVG editor  ·  final
rectangle "src/main.ts\ncomposition root" as main #D9EFED
rectangle "cli\nRepl / CommandDispatcher" as cli
rectangle "application\nEditor / CommandHistory\ncommands / DocumentFormatter" as app
rectangle "application/ports\nDocumentStore" as port #FFF0D8
rectangle "infrastructure\nLocalDocumentStore / SvgCodec\nSvgTransform" as infra
rectangle "domain\nSvgDocument / ShapeFactory\nGroup / concrete shapes" as model #E1EFDF
main --> cli
main --> app
main --> infra
cli --> app
app --> port
infra ..> port : implements
app --> model
infra --> model
port --> model
legend bottom
  Solid arrow = depends on   /   Dashed arrow = implements
endlegend
@enduml
```

</details>

[原分发器](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/cli/CommandDispatcher.ts) 导入具体编辑命令。[CreateCommand.execute](https://github.com/Wuyh11/lab2-cli-plugin/blob/final/src/application/commands/CreateCommand.ts) 与读盘路径都直接依赖图形工厂，扩展类型需修改集中创建逻辑。

### 重构后 · [phase2-deps.puml](diagrams/phase2-deps.puml)

```mermaid
flowchart TD
  M["src/main.ts"] --> A["assembly / DefaultAssembly、ConfigLoader、PluginPipeline"]
  M -->|A 选择可选插件| P["plugins / 内置包与可选包"]
  A -->|内置包或 B 的动态加载| P
  subgraph K["src/kernel"]
    C["cli / application"] --> R["registries"]
    I["infrastructure"] --> R
    R --> E["extension-points / ports"]
    I -. 实现端口 .-> E
    C --> E
    E --> D["domain"]
    I --> D
    C --> D
  end
  A --> C
  A --> I
  A --> R
  P --> E
  P --> D
```

<details>
<summary>展开完整 PlantUML 图 · phase2-deps.puml</summary>

```plantuml
@startuml
!pragma layout smetana
skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam defaultFontName SansSerif
skinparam defaultFontSize 14
skinparam ArrowColor #405B78
skinparam ArrowFontColor #334E68
skinparam rectangle {
  BorderColor #446B92
  BackgroundColor #EEF6FF
  FontColor #132F49
  RoundCorner 12
}
skinparam nodesep 35
skinparam ranksep 38
title Phase 2  /  SVG editor  ·  plugin architecture
rectangle "src/main.ts\nCLI composition root" as main #D9EFED
rectangle "src/assembly\nDefaultAssembly / ConfiguredAssembly\nConfigLoader / PluginPipeline" as assembly #D9EFED
rectangle "plugins/*\nbuiltin-shapes / builtin-commands\nshape-box / command-stats / command-dir" as plugins #FFF0D8
rectangle " " {
  rectangle "cli / application\nCommandDispatcher / Editor\noperations / DocumentFormatter" as app
  rectangle "infrastructure\nSvgCodec / LocalDocumentStore\nFsDirectoryAdapter" as infra
  rectangle "registries\nKernelRegistries" as reg
  rectangle "extension-points / ports\nShapeProvider / Command / TreeDecorator\nAttributeHandler / DocumentStore / DirectoryReader" as api #E1EFDF
  rectangle "domain\nShape / Group / SvgDocument" as model #E1EFDF
}
main --> assembly
main --> plugins : A
assembly --> plugins : built-ins / B
assembly --> app
assembly --> infra
assembly --> reg
app --> reg
infra --> reg
reg --> api
app --> api
infra ..> api : implements ports
plugins ..> api : implements / uses
plugins --> model
api --> model
app --> model
infra --> model
legend bottom
  Blue frame = src/kernel. Arrows point to dependencies.
  B resolves modules at runtime. Built-in commands also use application/InputNumber.
endlegend
@enduml
```

</details>

插件通过内核契约注册，内核没有指向装配层和具体插件的依赖。内置命令包还使用 `application/InputNumber`。`dir` 依赖 `DirectoryReader`，由 `DefaultAssembly` 注入 `FsDirectoryAdapter`。测试可以传入内存替身。详见 [适配器角色与路径规则](dir-adapter.md)。

## 插件装配

| 步骤 | A · 代码装配 | B · 配置装配 |
|---|---|---|
| 入口 | [main.ts](../src/main.ts) 将 stats、dir、box 交给 [DefaultAssembly](../src/assembly/DefaultAssembly.ts) | [createConfiguredAssembly](../src/assembly/ConfiguredAssembly.ts) 关闭自动内置项，交给 [ConfigLoader.load](../src/assembly/loader/ConfigLoader.ts) |
| 清单 | 内置插件读取包清单，其余使用模块导出的 `name` 与 `contributes` | 从入口向上找到最近的 `package.json`。有效配置必须列出所需的完整集合 |
| 激活 | `PluginPipeline.loadSync`，异步激活会失败 | `PluginPipeline.load` 依序等待激活，将 `options` 传给插件 |
| 失败 | 记录插件错误，继续组装后续项 | 单个插件失败仍继续。配置文件整体无效时报告 `error: invalid plugin config` 并仅加载内置项。合法的空数组不会回退 |

[plugins.config.json](../plugins.config.json) 的 `plugins` 为有序数组。`module` 是非空字符串。相对路径以配置所在目录为基准，也可提供绝对路径或由 Node ESM 解析的包名。目录入口先看 `main`，再尝试 `index.js`、`index.ts`。`enabled` 默认为启用，`options` 可省略或为对象。以下精简配置只保留内置插件，可在仓库根目录另存后用 `--config` 指定。

```json
{
  "plugins": [
    { "module": "./plugins/builtin-shapes/index.ts" },
    { "module": "./plugins/builtin-commands/index.ts" },
    { "module": "./plugins/shape-box/index.ts", "enabled": false, "options": {} }
  ]
}
```

以 [shape-box/package.json](../plugins/shape-box/package.json) 为例，清单的关键字段如下。

```json
{
  "name": "@svgframe/plugin-shape-box",
  "contributes": {
    "shapes": ["box"],
    "attributes": ["box-fill", "box-label"]
  }
}
```

[PluginPipeline.commit](../src/assembly/PluginPipeline.ts) 比较包名和四组注册名。`shapes`、`commands`、`decorators`、`attributes` 都是字符串数组，缺省按空数组处理。比较前排序，实际提交仍保持注册顺序。同一插件暂存时判重，再检查已注册项。若提交到一半失败，只逆序注销本插件已提交的项。外部副作用不在回滚范围内。

[加载器测试](../tests/loader/config-loader.test.ts) 覆盖配置错误、模块缺失、无默认导出、清单不符、激活异常和重复注册。入口文件存在但内部依赖缺失，按加载或激活失败处理。不能将其误报为插件入口不存在。

## 验收记录

运行环境为 Node.js 24.22.3。`final` 是带注释的标签，标签对象为 `4885af5630f601c641ac76ae681ee65f2b07f254`，解引用提交为 `bd24180aa56d20f0e73aa640a532f4ac69c5d5af`。本次检查未移动标签。

| 检查 | 本次结果 |
|---|---|
| 历史回归 | 独立导出 `final`，原 39 项测试通过。当前版本 `npm run check` 通过 72 项，`npm run build` 成功 |
| 兼容性 | 相同工作目录和输入下，仅保留内置插件的配置与 `final` 比较，§6 和 `examples/flowchart.commands` 的 stdout、stderr 均逐字节一致 |
| A/B 输出 | §6 基础会话、流程图、§6.1 box、stats/dir 四组均通过。§6 保留非法分组和保存后 undo 两个预期错误 |
| box 内容 | 保存 8 个元素，两个 g 均保留 `data-kind="box"`。n2 颜色为 `#f5a623`，撤销后文本为“处理数据”。未接入标签时 tree 行尾没有 `(box)` |
| 依赖隔离 | 检查加载器的导入和分支，实际使用 `import(url)`。dir 插件没有直接引用 fs。由 `415163c` 到本次核对点，内核和两个内置包均无差异 |

### 复现会话

在干净的仓库根目录执行。`box-session.txt` 会写入 `flowchart-box.svg`。复跑前请保留有用的同名文件。脚本会检查退出状态和两个输出流。带参数时仍应单独检查业务结果，因为两个进程也可能返回完全一样的错误。

```sh
npm run check
npm run build
node --import tsx scripts/verify-dual-assembly.ts
node --import tsx scripts/verify-dual-assembly.ts doc/transcript/box-session.txt
node --import tsx scripts/verify-dual-assembly.ts doc/transcript/commands-session.txt
```

基础会话从 [Phase 1 §6](../phase_cli_1.md) 提取，只调整读写路径。以下命令把产物写入临时目录。

```sh
tmpdir=$(mktemp -d)
sed -n '/^## 6\. /,/^### 6\.1 /s/^svg> //p' phase_cli_1.md |
  sed -e 's|^read other.svg|read examples/other.svg|' -e "s|^save demo.svg|save \"$tmpdir/demo.svg\"|" > "$tmpdir/basic.commands"
node --import tsx scripts/verify-dual-assembly.ts "$tmpdir/basic.commands"
```

### 过程提交与变更边界

这些提交是当前可定位的证据。最终按作业原文逐条对应六个过程节点，不能仅凭提交数量确认达标。

| 变更 | 提交 | 审计范围 |
|---|---|---|
| 微内核和内置包 | `29ca282`，合并 `415163c` | 建立冻结后的对比起点 |
| 暂存、装配、测试 | `05b9540`、`fd9b2da`、`b9c88cb`，合并 `1423bf0` | 两个入口共享校验与回滚 |
| box 方式 A / B | `3ae6032` / `65f5497` | 同一父提交分别改变 `src/main.ts` 或 `plugins.config.json`，两次排除新增包后差异均为空 |
| stats / dir | `24d3ee3` / `6a7215a` | 分别排除新增包后差异均为空。两个命令的装配接线随 dir 一起提交 |
| 树标签和度量 | 待合并 | 分别核对标签插件提交和自动生成结果 |

```sh
git rev-parse final 'final^{commit}'
git diff --exit-code 415163c HEAD -- src/kernel plugins/builtin-commands plugins/builtin-shapes
for pair in 3ae6032:shape-box 65f5497:shape-box 24d3ee3:command-stats 6a7215a:command-dir; do
  rev=${pair%:*}
  plugin=${pair#*:}
  git diff --exit-code "$rev^" "$rev" -- src/kernel plugins ":(exclude)plugins/$plugin" || break
done
rg -n 'import|require|switch' src/assembly/loader
rg -n "node:fs|from ['\"]fs['\"]" plugins/command-dir
```

最后一项预期没有匹配，`rg` 因而返回 1。新增插件时应再对其独立提交执行相同的排除检查。待两种树标签、ADR 003 和 `scripts/generate-metrics.ts` 合并后，重新检查禁用、单独启用与同时启用的输出，执行 `node --import tsx scripts/generate-metrics.ts` 更新 [度量目录](../docs/metrics/)。按最终提交复测和核对标签后，再由团队确认发布 `p2`。

## 关联材料

- [ADR 001 · 处理器冲突与事务](adr/001-attribute-handler-contract.md) 解释默认优先级和失败回滚。
- [ADR 002 · box 读回](adr/002-box-downgrade-policy.md) 区分已装插件时结构残缺与未安装时的普通分组回退。
- [ADR 004 · 清单校验](adr/004-manifest-validation.md) 说明原子注册与既有插件保护。
- [Part 1 · VS Code 仓库](https://github.com/Wuyh11/lab2-vscode-svg) 的 A.3 详见该仓库 `doc/analysis.md`。宿主控制 Provider 回调。文件标记提供显示元数据，大纲将纯解析树适配为可导航符号。与 CLI 的完整文档解码不同，导航必须保留源码范围和无 ID 的原貌，能处理编辑中的残缺输入。
- [AI 协作记录](ai-log.md) 区分自动复核和人工纠错。
