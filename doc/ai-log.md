# AI 协作检查与修正记录（`lab2-cli-plugin`）

> 每当人工检查发现并修正 AI 建议或代码中的问题时，按以下模板追加一条记录。

<!-- 模板：
### [YYYY-MM-DD] <简短标题>（记录人：<姓名>）
- **AI 原先的建议/实现**：...
- **人工检查发现的问题**：...
- **修正方案与验证结果**：...
-->

## 2026-12-15 · 成员 6 自动复核

以下是 Codex 运行和自查的结果，单独保留，不计入人工发现的 AI 错误。

**检查对象**　[四类扩展点与实际调用链](README.md#扩展点清单)、[双装配脚本](../scripts/verify-dual-assembly.ts) 和冻结基线 `final`。

**发现与处理**　任务卡的接口草案与源码有差异。例如图形注册键为 `name`，树标签分为 `decorateRoot` 和 `decorateShape`。技术说明按源码定位。双装配脚本对指定会话只比较进程状态及输出流，所以另外检查了 box 生成的 SVG 和基础会话的两条预期错误。

**验证证据**　当前版本 72 项测试通过，基线 39 项通过。§6、流程图、box、stats/dir 四组 A/B 输出一致。三种可选插件的四个独立新增提交均通过内核和既有插件差异审计。详见[验收记录](README.md#验收记录)。尚未将树标签和最终度量算入验收。

## 人工复核汇总

### [2026-12-13] PR #2 人工复核发现 `npm start` 编译产物 ENOENT 与目录模块解析缺陷（记录人：Wuyh11 / 成员 1）
- **AI 原先的建议/实现**：成员 2 在 PR #2（`b9c88cb`）中通过 `new URL('../../plugins/builtin-shapes/package.json', import.meta.url)` 加载内置清单，且 `ConfigLoader` 直接对相对路径调用 `import(url)`；`npm run check`（`tsx` 运行）全部通过，未触发错误。
- **人工检查发现的问题**：
  1. **P0**：运行 `npm run build && npm start`（`node dist/src/main.js`）立即抛 `ENOENT` 崩溃——因为 `tsc` 不会复制 `package.json` 到 `dist/plugins/` 下，相对路径在编译产物中失效；
  2. **P1**：当 `plugins.config.json` 按题目文档 §6 写法传入目录路径（如 `./plugins/dir-plugin`）时，`nearestManifest` 会跳过插件目录自身的 `package.json` 误读仓库根清单，且 `import(dirUrl)` 报 `ERR_UNSUPPORTED_DIR_IMPORT`。
- **修正方案与验证结果**：在 commit `7dde3c4` 中，改造 `DefaultAssembly.ts` 兼容从 `src/` 与 `dist/` 查找内置 `package.json`，并在 `ConfigLoader.ts` 新增 `resolveDirectoryEntry` 解析目录的 `package.json#main` 及默认入口，补充单测（`tests/loader/config-loader.test.ts`）。复测 `npm run check`（57/57）、`npm run build`、`npm start` 与 `verify-dual-assembly.ts` 全部通过后合并 PR #2。

### [2026-12-10] 修正 Node 20 下 `npm test` 无法发现子目录插件测试的问题（记录人：Wuyh11 / 成员 1）
- **AI 原先的建议/实现**：在微内核重构阶段尝试使用 `node --import tsx --test tests` 和 `"tests/**/*.test.ts"` 替代 Phase 1 的 `tests/*.test.ts`。
- **人工检查发现的问题**：实测本机 Node.js v20.20.2 下 `node --test tests` 只扫描 `.js`/`.mjs`（返回 0 tests），而带引号的 `tests/**/*.test.ts` 在 Node 20 直接报文件不存在；若不修复，成员 2–5 新增在 `tests/loader/` 与 `tests/plugins/` 下的测试会被静默漏跑。
- **修正方案与验证结果**：新增跨平台递归发现脚本 `scripts/run-tests.mjs` 并在 `package.json` 将 `test` 指向该脚本（commit `29ca282`），后续全部 75 项测试（含 `tests/loader/` 与 `tests/plugins/`）均被 `npm run check` 稳定执行。
