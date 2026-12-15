# dir 与目录适配器

| 角色 | 实现与职责 |
| --- | --- |
| Client | `plugins/command-dir/index.ts` 注册 `dir`，调用 `cwd()` 获取本次工作目录，只读直接子项并格式化。 |
| Target | `src/kernel/ports/DirectoryReader.ts` 约定 `readEntries(path)` 返回只读的 `{ name, kind }` 列表。 |
| Adapter | `src/kernel/infrastructure/FsDirectoryAdapter.ts` 把系统目录项转换成端口类型。 |
| Adaptee | `node:fs/promises` 的 `readdir(path, { withFileTypes: true })` 提供 `Dirent`。 |

两种装配共用 `DefaultAssembly` 注入的适配器。`dir` 忽略 `.` 和 `..`，保留隐藏项。先列目录，再列文件，组内按 UTF-16 码元升序，避免依赖系统区域设置。符号链接和其他特殊项显示为 `[FILE]`，不跟随链接。读取失败由分发器输出 `error: cannot read directory: <path>`，随后继续命令循环。

运行 `npm run cli`（代码装配）或 `npm run cli -- --config plugins.config.json`（配置装配）。可分别从 `src/main.ts` 的插件数组或配置文件移除对应条目，禁用 `stats` 或 `dir`。两个命令都不提交编辑操作，`stats` 需要文档，`dir` 不需要。

`node --import tsx --test tests/plugins/command-dir.test.ts` 先注入内存替身，再在固定临时目录启动两种真实 CLI，输入 [命令会话](transcript/commands-session.txt)，比较输出字节及目录内容。输出只保存在内存中。两次 `dir` 都应得到：

```text
[DIR]  docs
[FILE] .hidden
[FILE] alias
```
