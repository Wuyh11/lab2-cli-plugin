# Lab2 Part 2：SVG CLI 插件式重构（`lab2-cli-plugin`）

仓库地址：https://github.com/Wuyh11/lab2-cli-plugin  
基线标签：`final`（Phase 1 冻结基线，**严禁删除/移动**） → 目标标签：`p2`

## 运行与验收入口

[架构说明、四个扩展点与验证记录](doc/README.md) · [插件配置](plugins.config.json) · [决策记录](doc/adr/) · [度量报告](docs/metrics/report.md) · [AI 协作记录](doc/ai-log.md)

在仓库根目录用 Node.js ≥ 20.6 执行。可分别启动两种方式，输入 `help` 查看实际已注册的命令，按 Ctrl+D 结束。

```sh
npm ci
npm run check
npm run build
npm run cli
npm run cli -- --config plugins.config.json
```

当前配置包含内置图形、内置命令、`stats`、`dir`、`box`、`tree-box-label`（`(box)`）和 `tree-modified-star`（`*`）。下文任务卡记录设计目标，已经落地的接口签名和插件范围以[实现清单](doc/README.md#扩展点清单)为准。

---

> **团队协作说明（非常重要）**：本仓库是 Lab2 验收最严格的工程核心，6 人均使用 AI Agent 开发。为防止 6 个 Agent 互相踩文件或破坏 `git diff` 零改动验收，**请严格遵守下方的“合并顺序 + 共享接口契约 + 每人文件边界 + 审计命令”**，并在开工前让 Agent 完整阅读 [AGENTS.md](./AGENTS.md)。

---

## 一、项目目标与三层架构

将 Phase 1 的 SVG CLI 重构为 **「微内核 / 装配层 / 插件包」** 三层架构，满足开闭原则（OCP）：
- **内核（`src/kernel/`）**：拥有领域模型、应用编排与 **4 个扩展点接口**；**零依赖**具体插件和装配层，禁用全部可选插件时 100% 兼容 Phase 1。
- **装配层（`src/assembly/`）**：负责**方式 A（代码装配组合根）**和**方式 B（`plugins.config.json` 动态加载器）**，两条路径共用同一注册、校验与回滚管道；加载器严禁硬编码插件导入/分支。
- **插件包（`plugins/*`）**：每个插件独立目录 + 独立 `package.json`（含 `contributes`），新增任一插件时对 `src/kernel` 与既有插件的 `git diff` **必须为空**。

```text
[plugins/*]  ──只依赖公开接口──▶  [src/kernel/ (domain + application + 4 extension points)]
                                                     ▲
[src/assembly/ (Way A root + Way B loader)] ─────────┘
```

> **特别提醒（Phase 1 既有架构单测）**：`tests/architecture.test.ts` 会检查 `src/` 下的代码规范（**每文件最多 1 个类且文件名与类名一致、禁止 `switch (` 语句、严格分层依赖**）。成员 1 重构内核时须同步更新分层白名单以匹配三层架构，且全员写代码时请勿在 `src/` 中使用 `switch (`。

---

## 二、共享接口契约（由成员 1 冻结，成员 2/3/4/5 共同遵守）

成员 1 须在 `src/kernel/extension-points/` 中固化以下 4 个扩展点接口与插件注册契约（成员 2–5 严格按此实现）：

1. **`ShapeProvider`**（图形扩展点）
   - 负责某类图形的：`kind: string`（如 `'rect'`、`'box'`）、`create(id, params, doc): Shape`（创建前可校验 id）、`deserialize(element, context): Shape | undefined`（支持 `data-kind` 识别与残缺处理）、`serialize?(shape, element): void`、`canUngroup?(shape): boolean`（`box` 返回 `false`）、`canRemoveChild?(container, child): boolean`（保护 `box` 必要子部件）。
2. **`Command`**（命令扩展点）
   - 负责单条 CLI 命令：`name: string`、`syntax: string`（供 `help` 展示）、`requiresDocument: boolean`（**关键**：取代 Phase 1 `CommandDispatcher` 中的硬编码 `['help', 'init', 'read']`，使 `dir` 可声明 `requiresDocument = false`）、`execute(args, context): string | Promise<string>`。
3. **`TreeDecorator`**（树标签扩展点）
   - 负责结构树行尾标签：`name: string`、`order?: number`（或在 ADR 中明确按注册顺序拼接）、`decorate(node: Shape | 'root', context): string | undefined`、可选文档事件订阅钩子（如 `onDocumentEvent(event)` 用于 `modified-star` 追踪编辑/保存/undo 状态，**状态必须保存在实例字段内，禁模块级变量**）。
4. **`AttributeHandler`**（属性语义扩展点）
   - 负责属性领域语义：`name: string`（稳定注册名，供 `contributes.attributes` 校验与重复检测）、`handles(shape: Shape, attr: string): boolean`（纯判断不改状态）、`apply(shape: Shape, attr: string, value: string, context: AttributeApplyContext): void`。
   - **事务契约**：内核在调用 `AttributeHandler.apply` 前克隆工作副本（或记录事务快照），若处理器修改多个子部件后正常返回，整体提交为**单个 undo/redo 单元**；若中途抛错，丢弃工作副本、保持原文档与 undo/redo 历史丝毫不变，且**绝不降级转入默认 `shape.set()`**。
5. **插件导出与清单契约（`PluginModule` & `PluginContext`）**
   - 每个插件包 `package.json` 声明 `name` 与 `contributes: { shapes?: string[], commands?: string[], decorators?: string[], attributes?: string[] }`。
   - 插件入口默认导出（`export default`）满足 `{ name: string; activate(ctx: PluginContext, options?: Record<string, unknown>): void | Promise<void> }`。
   - `PluginContext` 提供 4 个注册方法：`registerShape(provider)`、`registerCommand(command)`、`registerTreeDecorator(decorator)`、`registerAttributeHandler(handler)`，以及受控的扩展服务注入（如 `dir` 所需的 `DirectoryReader` 端口）。

---

## 三、严格合并顺序（防止 `git diff` 验收翻车）

> **绝对红线**：不要在“内核还没冻结”时把内核改动和新增插件混在同一条 commit 里！

1. **阶段 1（先合并到 `main`）**：**成员 1** 完成微内核重构并合并到 `main`（完成三层拆分、4 扩展点接口、Phase 1 内置命令/图形插件化、Phase 1 回归全绿）。
2. **阶段 2（基于阶段 1 的 `main` 合并）**：**成员 2** 完成双装配加载器并合并到 `main`（完成方式 A 组合根 + 方式 B 动态加载器 + 6 类错误回滚测试）。
3. **阶段 3（基于阶段 2 的 `main`，以下 3 人完全并行，互不冲突，各自独立 PR 合并）**：
   - **成员 3**（`box` 图形与属性插件）：只在 `plugins/shape-box/` + `tests/plugins/` + 装配入口/配置里改动 → **内核 diff 必为 0**！
   - **成员 4**（`stats` & `dir` 命令插件）：拆为 2 个独立提交/PR（`stats` 与 `dir`），只在 `plugins/command-stats/`、`plugins/command-dir/` + `tests/plugins/` + 装配入口/配置里改动 → **内核 diff 必为 0**！
   - **成员 5**（树标签插件 & Metrics 脚本）：只在 `plugins/tree-modified-star/`、`plugins/tree-box-label/`、`scripts/`、`docs/metrics/` 中改动 → **内核 diff 必为 0**！
4. **阶段 4（总装收尾）**：**成员 6** 整合 `doc/README.md`、PlantUML 图、≥3 篇 ADR、跑通双装配逐字节一致脚本与 `git diff` 审计，打 tag `p2`。

---

## 四、6 人详细任务卡（Agent-Ready Specs）

### 成员 1：微内核重构与 4 个扩展点接口（第 1 批核心阻塞项）
- **允许创建/修改的文件**：`src/kernel/**`、`plugins/builtin-shapes/**`、`plugins/builtin-commands/**`、`src/infrastructure/**`、`src/cli/**`、`src/main.ts`、`tests/architecture.test.ts`（适配三层规则）
- **具体要做什么**：
  1. 将 Phase 1 `domain` 与 `application` 迁入 `src/kernel/`，在 `src/kernel/extension-points/` 定义 `ShapeProvider`、`Command`、`TreeDecorator`、`AttributeHandler`、`PluginContext` 与 4 个对应的注册表类（`ShapeRegistry`、`CommandRegistry`、`TreeDecoratorRegistry`、`AttributeHandlerRegistry`）。
  2. 消除 `CommandDispatcher` 中的硬编码命令表和 `['help', 'init', 'read']` 白名单判断，改为通过 `CommandRegistry` 与 `command.requiresDocument` 分发。
  3. 改造 `Editor` / `SetCommand` 支持 `AttributeHandlerRegistry`：有处理器命中时执行原子事务（单次 undo/redo + 抛错完全回滚、不降级默认处理）；无处理器命中时走 Phase 1 原属性白名单。
  4. 改造 `DocumentFormatter` 接入 `TreeDecoratorRegistry`：无标签时 `tree` 输出与 `final` **逐字节一致**；多标签按固定顺序以空格拼接在行尾；暴露文档变更事件（编辑/保存/undo/redo/init/read）供装饰器订阅。
  5. 改造 `SvgCodec` / `ShapeFactory` 接入 `ShapeRegistry`：未注册 `data-kind` 的 `<g>` 自动降级为普通 `Group`；将 Phase 1 原有 6 种图形与内置命令封装到 `plugins/builtin-shapes/` 与 `plugins/builtin-commands/`。
  6. 预留 `DirectoryReader` 端口接口供成员 4 的 `dir` 命令依赖，避免成员 4 后续回头改内核。
- **验收标准**：`npm run check` 全绿；禁用所有 Phase 2 可选插件后，Phase 1 原有 39 项测试与 `examples/flowchart.commands` 输出逐字节不变。
- **给 Agent 的启动指令**：
  > 请先完整阅读 `AGENTS.md`、`README.md` 以及 `src/` 与 `tests/architecture.test.ts`。新建独立分支完成成员 1 的微内核重构：建立 `src/kernel/extension-points/` 的 4 个扩展点与注册表，实现 `AttributeHandler` 原子事务与回滚、去除 `CommandDispatcher` 硬编码、接入 `TreeDecorator` 与 `ShapeRegistry`，并确保 `npm run check` 全绿且不违反 `architecture.test.ts`（注意禁用 `switch (`）。

---

### 成员 2：双装配加载器、错误回滚与一致性校验（第 2 批）
- **依赖**：等待成员 1 合并微内核重构到 `main`
- **允许创建/修改的文件**：`src/assembly/**`、`src/main.ts`（接入 `--config` 参数）、`plugins.config.json`、`tests/loader/**`、`scripts/verify-dual-assembly.ts`、`doc/adr/004-manifest-validation.md`
- **具体要做什么**：
  1. 在 `src/assembly/` 实现统一插件加载管道（`PluginPipeline`）：无论是方式 A（代码组合根）还是方式 B（配置文件），都经过**同一套暂存注册 → 清单校验 → 重复检查 → 原子提交 / 失败回滚**逻辑。
  2. 在 `src/assembly/loader/` 实现动态加载器（**严禁出现任何具体插件名的 `import`/`require`/`switch`/映射表**）：
     - 解析 `plugins.config.json`（相对路径以配置文件所在目录为基准，包名按 Node ESM 解析）；
     - 按数组顺序加载，`enabled: false` 完全跳过，透传 `options` 给 `activate(ctx, options)`；
     - 读取插件 `package.json` 的 `contributes`（`shapes`/`commands`/`decorators`/`attributes` 缺省为空），对比实际暂存注册集合。
  3. 严格按 [AGENTS.md](./AGENTS.md) 第 5 节逐字格式处理全部 6 类错误（打印 `error: ...`、回滚该插件全部暂存注册、保留已成功插件、继续启动 CLI 不退出）：
     - `error: plugin not found: <module>`（注意：文件存在但内部语法/依赖报错属于激活/加载失败，不得误报 not found！）
     - `error: plugin has no default export: <module>`
     - `error: plugin manifest mismatch: <name> (declared: …, registered: …)`
     - `error: plugin failed to activate: <name> (<reason>)`
     - `error: duplicate registration: <category>/<name>`
     - `error: invalid plugin config`（回退默认内置能力启动）
  4. 编写 `tests/loader/` 覆盖上述全部 6 类错误、回滚验证（失败插件前半段注册的命令/图形不得残留）与 `enabled: false`。
  5. 编写 `scripts/verify-dual-assembly.ts` 对比方式 A 与方式 B（`--config plugins.config.json`）在相同输入脚本下的输出逐字节一致；撰写 `doc/adr/004-manifest-validation.md`。
- **验收标准**：`npm run check` 全绿；`rg -n "import|require|switch" src/assembly/loader` 人工审计无任何具体插件硬编码。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md`（特别是第 5 节逐字错误契约）和 `README.md`，基于最新 `main` 新建独立分支完成成员 2 的任务：实现方式 A/B 共用的注册回滚管道与动态加载器，补全 6 类错误与回滚单测及双装配一致性脚本，确保 `src/assembly/loader` 零硬编码插件名。

---

### 成员 3：`box` 复合图形插件与 `AttributeHandler`（第 3 批并行）
- **依赖**：成员 1、2 合并到 `main`（方式 A / 方式 B 演示提交请拆分为独立清晰 commit）
- **允许创建/修改的文件**：`plugins/shape-box/**`、`tests/plugins/shape-box.test.ts`、`doc/transcript/box-session.txt`、`doc/adr/001-attribute-handler-contract.md`、`doc/adr/002-box-downgrade-policy.md`，以及方式 A 顶层组合根或 `plugins.config.json`
- **严格禁止修改**：`src/kernel/**`、`src/assembly/loader/**`、`plugins/builtin-*/**` 及其他插件目录
- **具体要做什么**：
  1. 在 `plugins/shape-box/` 创建独立 `package.json`（声明 `contributes: { shapes: ["box"], attributes: ["box-fill", "box-label"] }` 或统一命名）及插件入口。
  2. 实现 `BoxShape` 与 `BoxShapeProvider`（`create box <id> <x> <y> <w> <h> "<label>" [in <gid>]`）：
     - 内部包含矩形 `<id>-rect` 与文本 `<id>-label`；
     - 创建前检查 `<id>`、`<id>-rect`、`<id>-label` 全局 id 冲突，任一冲突整条命令失败不留残余；
     - 支持 `in`、整体 `move`、嵌套；拒绝 `ungroup`；阻止或保护必要子部件被直接 `delete` / `addto` 移走；
     - 序列化输出 `<g id="..." data-kind="box">`，未装插件读回自动降级为普通 `g`；已装插件读入残缺 `box` 时按 ADR 执行明确拒绝或警告降级（重复 id 必须拒绝整次读入且保持原文档不变）。
  3. 实现 `AttributeHandler`：
     - `set n1 fill <color>` → 修改内部 `n1-rect` 的 `fill`；
     - `set n1 label "<text>"` → 修改内部 `n1-label` 的文本内容；
     - 验证单次 `undo` / `redo` 原子恢复；模拟处理器修改一半抛错，验证文档与 undo/redo 历史完全回滚且不走默认处理。
  4. 复现 `phase_cli_1.md` §6.1 的 `box` 会话并保存纯命令输入文件到 `doc/transcript/box-session.txt`。
  5. 撰写两篇 ADR：`001-attribute-handler-contract.md`（多处理器冲突策略 + 原子事务契约）、`002-box-downgrade-policy.md`（id 派生、残缺读回与子部件保护策略）。
- **验收标准**：`npm run check` 全绿；`git diff HEAD`1 HEAD -- src/kernel plugins ':(exclude)plugins/shape-box'` 输出为空！
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md`、`README.md` 与 `phase_cli_1.md` §4.4 / §6.1，基于最新 `main` 新建独立分支完成成员 3 的任务：实现 `plugins/shape-box/`（含 `ShapeProvider` 与 `AttributeHandler`）、独立单测（含原子 undo/redo、抛错回滚、多处理器冲突、降级与残缺读回）及两篇 ADR。绝对不要修改 `src/kernel` 或既有插件！

---

### 成员 4：命令插件 `stats` 与 `dir`（含文件系统适配器，第 3 批并行）
- **依赖**：成员 1、2 合并到 `main`（`stats` 与 `dir` 建议拆为两个独立 commit，方便各自做 `git diff` 审计）
- **允许创建/修改的文件**：`plugins/command-stats/**`、`plugins/command-dir/**`、`tests/plugins/command-stats.test.ts`、`tests/plugins/command-dir.test.ts`、`doc/transcript/commands-session.txt`、`doc/dir-adapter.md`，以及装配配置
- **严格禁止修改**：`src/kernel/**`、`src/assembly/loader/**`、`plugins/builtin-*/**` 及其他插件目录
- **具体要做什么**：
  1. **实现 `plugins/command-stats/`**：
     - 独立 `package.json`（`contributes: { commands: ["stats"] }`）。
     - DFS 遍历画布子节点，统计叶子各类型数量（按首次出现顺序）与容器数（`g` 与 `box` 计入 containers，根 `svg` 不计入，`box` 内部叶子照常计数）；
     - 逐字格式：`rect: 3  circle: 1  text: 2  (total 6, containers 2)`；空文档：`(total 0, containers 0)`；不改文档、不进 undo 栈；`help` 可见，卸载后报 `error: unknown command: stats`。
  2. **实现 `plugins/command-dir/`（强制适配器模式）**：
     - 独立 `package.json`（`contributes: { commands: ["dir"] }`）；`requiresDocument = false`（未 `init`/`read` 时也可用）。
     - **核心红线**：`dir` 命令核心类 **严禁 import `node:fs`**！只依赖抽象接口 `DirectoryReader`；在独立适配器文件（如 `FsDirectoryAdapter.ts` 或装配层注入）封装 `node:fs/promises`。
     - 行为与逐字格式：列出当前进程 `process.cwd()` 直接子项（不递归、`read`/`save` 不改变 cwd）；含 `.` 开头隐藏项，排除 `.` 和 `..`；目录 `[DIR]  <name>`（**两个空格**），文件 `[FILE] <name>`（**一个空格**）；目录在前、文件在后，各组按名称稳定升序；空目录输出 `(empty directory)`；读取失败输出 `error: cannot read directory: <path>` 且不退出 CLI；不影响文档、dirty 与 undo/redo 历史。
  3. **独立测试**：
     - `dir` 使用内存测试替身（Fake `DirectoryReader`）覆盖混合文件/目录、空目录、隐藏项、读取失败、稳定排序、无文档可用、不影响 undo；
     - 另用 `os.tmpdir()` 临时目录测试真实 `FsDirectoryAdapter` 集成运行，并保证测试目录只读不污染；
     - 撰写 `doc/dir-adapter.md` 说明 Target / Adaptee / Adapter / Client 角色对应关系及符号链接显示策略。
- **验收标准**：`npm run check` 全绿；`rg -n "node:fs|from ['\"]fs['\"]" plugins/command-dir`（命令核心类）无违规调用；`git diff` 零内核改动审计通过。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md`（特别是第 4、5 节逐字格式和 `fs` 隔离红线）和 `README.md`，基于最新 `main` 新建独立分支完成成员 4 的 `stats` 与 `dir` 插件、测试替身单测、临时目录集成测试与适配器文档。绝对不要修改 `src/kernel` 或既有插件！

---

### 成员 5：双树标签插件与自动化 Metrics 脚本（第 3 批并行）
- **依赖**：成员 1、2 合并到 `main`
- **允许创建/修改的文件**：`plugins/tree-modified-star/**`、`plugins/tree-box-label/**`、`tests/plugins/tree-decorators.test.ts`、`scripts/generate-metrics.ts`、`docs/metrics/**`、`doc/adr/003-dirty-semantics.md`
- **严格禁止修改**：`src/kernel/**`、`src/assembly/loader/**`、`plugins/builtin-*/**` 及其他插件目录
- **具体要做什么**：
  1. **实现 `plugins/tree-modified-star/`**：
     - 独立 `package.json`（`contributes: { decorators: ["modified-star"] }`）。
     - 为未保存变化的行尾追加 `*`；所有状态（如 dirty id 集合、保存点快照）必须封装在类实例字段中，**严禁模块级变量**。
     - 编写完整状态机单测：**新建/编辑 → 保存（`*` 清除）→ 再编辑（`*` 出现）→ `undo` 回到保存点 → `redo`** 全分支覆盖。
  2. **实现 `plugins/tree-box-label/`**：
     - 独立 `package.json`（`contributes: { decorators: ["box-type-label"] }`）。
     - 识别 `box` 容器行并追加 `(box)` 标签，与 `modified-star` 完全互不感知，可单独启停或同时并存（并存时按 ADR 约定顺序拼接）。
     - 验证禁用全部树标签时，`tree` 输出与 `final` **逐字节一致**。
  3. 撰写 `doc/adr/003-dirty-semantics.md`：明确三处取舍——① dirty 按内容对比（undo 回到保存点 `*` 消失）还是按编辑历史；② 子节点修改时祖先容器行（含根 `svg`）是否传播 `*`；③ 同一行多个标签的拼接顺序（以及新建节点是否立即标 `*`）。
  4. **编写自动化度量脚本 `scripts/generate-metrics.ts`**（生成输出到 `docs/metrics/`，**严禁手填数字**）：
     - 从 git 历史自动统计 `final` 与当前 `HEAD`/`p2` 的文件清单与职责；
     - 按「内核（`src/kernel`）/ 装配处（`src/assembly` + `src/main.ts`）/ 插件（`plugins/*`）」三类拆分精确统计代码行数（排除 `node_modules`、`dist` 与测试/文档）；
     - 自动计算每个文件及总体从 `final` → `p2` 的**圈复杂度增量**并输出 Markdown/JSON 报告到 `docs/metrics/`。
- **验收标准**：`npm run check` 全绿；`git diff` 零内核改动审计通过；运行 `node --import tsx scripts/generate-metrics.ts` 可一键重现 `docs/metrics/` 全部数据。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md` 和 `README.md`，基于最新 `main` 新建独立分支完成成员 5 的任务：实现 `plugins/tree-modified-star/`、`plugins/tree-box-label/`（禁模块级变量）、状态机单测、`doc/adr/003-dirty-semantics.md`，以及读取 git 历史计算三类 LOC 与 `final`→`p2` 圈复杂度增量的 `scripts/generate-metrics.ts`。绝对不要修改 `src/kernel` 或既有插件！

---

### 成员 6：文档统筹、PlantUML 架构图、过程验收与打 `p2` Tag（贯穿全流程）
- **允许创建/修改的文件**：`doc/README.md`、`doc/diagrams/*.puml`、`doc/ai-log.md`、`README.md`（如需同步最终命令）
- **具体要做什么**：
  1. 在 `doc/README.md` 中完整编写并汇总作业第 7 节要求的全部文档项：
     - **扩展点清单**（表格逐项精确到：**接口名、职责、内核调用位置的文件名与函数名、已有实现、禁用可选扩展时的行为、违约报错方式**——无法对应真实代码的条目按未交付计！）；
     - **两种装配方式说明与 `plugins.config.json` / `contributes` 配置格式**；
     - **重构前后的模块依赖图（PlantUML）**：放至 `doc/diagrams/phase1-deps.puml` 与 `doc/diagrams/phase2-deps.puml` 并嵌入文档；
     - 索引 ≥ 3 篇 ADR（成员 2/3/5 产出）与 `dir` 适配器说明（成员 4 产出）；
     - 汇总全员 `doc/ai-log.md` 与第一部分 A.3 链接/分析摘要。
  2. 执行全套最终验收审计：
     - 核对 6 个过程节点 commit 完整；
     - 运行双装配逐字节一致脚本（覆盖 Phase 1 §6 基础会话、§6.1 box 会话、`stats`/`dir` 会话）；
     - 运行 `scripts/generate-metrics.ts` 更新最终 `docs/metrics/`；
     - 验证 `final` tag 未被改动，验收全部通过后在最终 commit 上打 `p2` tag 并推送。
- **验收标准**：`npm run check` 全绿，扩展点清单每一行都能在源码里精确定位，双装配 diff 为空，存在 `final` 和 `p2` 两个 tag。
- **给 Agent 的启动指令**：
  > 请先阅读 `AGENTS.md`、`README.md` 和仓库当前所有源码与 `doc/adr/`，新建独立分支完成成员 6 的任务：编写 `doc/README.md`（逐项核对真实文件名与函数名的扩展点清单、PlantUML 重构前后依赖图、双装配说明与 ADR 索引），并运行全量检查与审计命令验证。

---

## 五、快速命令与协作规范

```bash
npm ci                                        # 安装依赖
npm run check                                 # tsc --noEmit && npm test（每次提交必跑）
node --import tsx --test tests/<file>.test.ts # 迭代期单文件快跑
npm run build                                 # 编译到 dist/
npm run cli                                   # 启动交互式 CLI
```

- 每次改动前必读 [AGENTS.md](./AGENTS.md)（Claude Code 自动读取 [CLAUDE.md](./CLAUDE.md)）。
- 人工发现并修正 AI 问题后，必须追加记录到 [doc/ai-log.md](./doc/ai-log.md)。
