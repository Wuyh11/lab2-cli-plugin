# Lab2 Part 2：SVG CLI 插件式重构（`lab2-cli-plugin`）

仓库地址：https://github.com/Wuyh11/lab2-cli-plugin  
基线标签：`final`（Phase 1 冻结基线，严禁修改） → 目标标签：`p2`

## 一、项目目标

以**框架设计者**的视角，将 Phase 1 的命令行 SVG 编辑器重构为 **「微内核 + 装配层 + 插件」** 三层架构，重点实践开闭原则（OCP）、命令模式、适配器模式与装饰器模式：
- 识别可扩展点并固化稳定微内核，实现**新增图形、命令、属性语义和树标签时内核改动为 0**；
- 同一个插件支持**代码装配（方式 A）**与**配置装配（方式 B）**，两者行为与输出逐字节一致；
- 禁用所有可选插件时，100% 保持 Phase 1 原有行为与 `tree` 输出兼容。

## 二、要做什么

### 1. 微内核与 4 个扩展点
在内核一侧定义 4 个扩展点接口（内核只依赖接口，不依赖任何具体实现）：
- `ShapeProvider`：现有 6 种图形全部改为插件式注册 + 新增 `box` 图形验证；
- `Command`：新增独立命令插件 `stats`、`dir`；
- `TreeDecorator`：新增行尾标签插件 `modified-star` (`*`)、`(box)`；
- `AttributeHandler`：新增 `box` 的 `fill` 与 `label` 属性处理器。

### 2. 命令插件：`stats` 与 `dir`
- `stats`：DFS 统计画布叶子图形数量（首次出现顺序）与容器数（`g`、`box`，不含根 `svg`），空文档输出 `(total 0, containers 0)`，不进 undo 栈。
- `dir`：列出 CLI 当前工作目录直接子项（`[DIR]  <name>` / `[FILE] <name>`，目录在前文件在后升序，含隐藏项不含 `.`/`..`，不依赖 SVG 文档且不影响 undo/dirty）。**强制使用适配器模式访问文件系统**，覆盖测试替身单测与临时目录测试。

### 3. 属性扩展点与事务契约（`AttributeHandler`）
- `set n1 fill ...` 修改内部矩形 `n1-rect`；`set n1 label ...` 修改内部文本 `n1-label`，不修改内核 `set` 分支或扩大白名单。
- 保证**一次 `set` 构成单个原子 undo/redo 单元**；处理器部分修改后抛错须完整回滚文档与 undo/redo 历史，不得转入默认处理。

### 4. 复合图形插件：`box`
- 含 `<id>-rect` 与 `<id>-label`，支持 `in`、`move`、嵌套，拒绝 `ungroup`；序列化带 `data-kind="box"`，未装插件读回时降级为普通 `g`。
- 处理 id 冲突、残缺读回与必要子部件保护；完整复现 Phase 1 §6.1 `box` 会话；接入 `box` 的 commit 对内核和既有插件 `git diff` 为 0。

### 5. 树标签插件：`modified-star` 与 `(box)`
- 两个标签并存且互不感知；状态封装在插件实例字段中（禁用模块级变量）；提供 `modified-star` 完整状态机单测；无标签时 `tree` 输出与 `final` 逐字节一致。

### 6. 双重装配与加载器
- 方式 A（组合根 `activate(ctx)`）与方式 B（`plugins.config.json` + 插件 `package.json` `contributes` 动态加载）共用同一条注册、校验与回滚路径。
- 加载器独立于内核，严禁硬编码插件导入/分支；优雅处理 4 类加载失败 + 重复注册 + 非法配置，按逐字契约报错、回滚暂存注册且不退出主程序。
- 两种方式对同一输入脚本的输出必须**逐字节一致**。

### 7. 文档、自动化度量与过程交付
- `doc/README.md`：扩展点清单（精确到文件名和函数名）、双装配说明、PlantUML 重构前后依赖图、**≥ 3 篇 ADR**、`dir` 适配器说明、AI 协作修正记录。
- `docs/metrics/`：提交脚本从 git 历史自动生成文件清单、内核/装配/插件代码行数拆分、`final` → `p2` 圈复杂度增量（严禁手填）。
- 按 6 个过程节点提交，收尾打 tag `p2`。

## 三、6 人分工方案（预计 12/10 – 12/15 完成并打 `p2` tag）

| 成员 | 角色 | 主责任务 | 交付与文档 |
|---|---|---|---|
| **成员 1** | 架构与微内核负责人 | 重构三层目录结构；定义 4 个扩展点接口与 `PluginContext`；将 Phase 1 既有 6 种图形与内置命令迁入插件注册机制 | 微内核代码、Phase 1 全量回归通过、Review 插件 PR 守住内核零改动 |
| **成员 2** | 双装配加载器负责人 | 实现方式 A 组合根与方式 B 动态加载器（`plugins.config.json` + `contributes`）；实现 6 类加载错误回滚测试与双装配逐字节一致校验脚本 | 加载器与测试、双装配校验脚本、ADR（清单校验时机） |
| **成员 3** | 图形与属性插件负责人 | 实现 `box` `ShapeProvider`（序列化/降级/id 冲突与子部件保护）与 `fill`/`label` `AttributeHandler`；实现原子 undo/redo 与抛错回滚测试；复现 §6.1 会话 | `box` 插件包与独立单测、ADR（属性契约、读回降级） |
| **成员 4** | 命令插件与适配器负责人 | 实现独立命令插件 `stats` 与 `dir`（`DirectoryReader` 接口 + `FsDirectoryAdapter` 适配器）；编写测试替身单测与临时目录集成测试 | `stats`/`dir` 插件包与测试、`dir` 适配器模式说明 |
| **成员 5** | 树标签插件与度量脚本负责人 | 实现 `modified-star` 与 `(box)` 两个互不感知的 `TreeDecorator`（实例字段状态封装 + 状态机单测）；编写从 git 历史自动生成 `docs/metrics/` 的统计脚本 | 树标签插件包与测试、`metrics` 统计脚本、ADR（dirty 与祖先传播） |
| **成员 6** | 文档统筹与验收审计负责人 | 统筹 `doc/README.md`（扩展点清单、PlantUML 重构前后依赖图、汇总 ADR 与 `doc/ai-log.md`）；核对 6 个过程节点与 `git diff` 审计，收尾打 `p2` tag | `doc/README.md` 最终整合与全项验收 |

## 四、快速运行（Node.js >= 20.6）

```bash
npm ci
npm run check     # tsc --noEmit && npm test
npm run build     # 编译到 dist/
npm run cli       # 运行交互式 CLI
```

## 五、协作规范

- 开发前请务必完整阅读 [AGENTS.md](./AGENTS.md)（Claude Code 通过 [CLAUDE.md](./CLAUDE.md) 自动加载），严格遵守内核零改动、逐字输出契约和 `git diff` 审计规则。
- 严禁把“改内核”和“新增插件”混入同一个 commit；严禁覆盖或删除 `final` tag。
- 人工发现并修正 AI 建议的问题时，请记录在 `doc/ai-log.md`。
