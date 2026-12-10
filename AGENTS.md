# AGENTS.md — `lab2-cli-plugin` (Part 2: SVG CLI Microkernel & Plugins)

> **Read this file in full before modifying any code.** Single source of truth for all AI coding agents (Antigravity, Claude Code, Cursor, Codex, Copilot) on the 6-person team.

## 1. Quick Commands

```bash
npm run check                                   # tsc --noEmit && npm test (MUST pass before commit)
node --import tsx --test tests/<name>.test.ts   # run a single test file while iterating
npm run build                                   # compile TS to dist/ (NEVER edit dist/ manually)
npm run cli                                     # run interactive CLI via tsx
```

### Mandatory Audit Commands (Run on every new-plugin PR)
```bash
# 1. Zero-diff check: adding a plugin MUST NOT modify kernel or existing plugins
git diff HEAD~1 HEAD -- src/kernel plugins ':(exclude)plugins/<new-plugin>'

# 2. Loader independence check: loader MUST NOT hardcode concrete plugins
rg -n "import|require|switch" src/assembly/loader

# 3. Adapter isolation check: dir command MUST NOT import fs directly
rg -n "node:fs|from ['\"]fs['\"]" plugins/command-dir
```

## 2. Architecture & Layer Boundaries

Baseline (`final` tag, **frozen — never delete/move**):
- `src/domain/` (`Shape`, `Group`, `Rect`, `Circle`, `Ellipse`, `Line`, `Text`, `ShapeFactory`, `SvgDocument`)
- `src/application/` (`Editor`, `CommandHistory`, `HistoryEntry`, `DocumentFormatter`, `commands/`, `ports/`)
- `src/infrastructure/` (`LocalDocumentStore`, `SvgCodec`, `SvgTransform`)
- `src/cli/` (`CommandDispatcher`, `Tokenizer`, `Arguments`, `Repl`) & `src/main.ts`

Target Phase 2 three-layer separation (strict directory separation so `docs/metrics/` scripts count LOC accurately):
```text
[Plugins]   ──depends on──▶  [Kernel: domain + application + 4 extension interfaces]
                                        ▲
[Assembly]  ──wires together────────────┘   (host entry + Way A root + Way B dynamic loader)
```
- **Kernel** defines the 4 extension interfaces: `ShapeProvider`, `Command`, `TreeDecorator`, `AttributeHandler`. Kernel **NEVER** imports Assembly or Plugins.
- **Plugins** import ONLY public kernel interfaces & domain abstractions — NEVER kernel internals or Assembly.
- **Assembly** owns Way A (code composition root) and Way B (`plugins.config.json` dynamic loader). Both MUST pass through the **exact same** registration, validation, and rollback pipeline.

## 3. Mandatory Workflow

1. **Before coding**: Run `git status` & `git branch` (NEVER commit to `main`). Check blast radius: a *"add plugin X"* task may ONLY edit `<new-plugin-dir>`, its tests, and either the single Way A root or `plugins.config.json`. Read finalized ADRs first.
2. **While coding**: Minimal, scoped edits only. Do NOT reformat unrelated files or touch `package-lock.json` without justification.
3. **Before reporting done**: Run `npm run check`, `git diff --stat`, and applicable audit commands. Report real command results.

## 4. Non-Negotiable Rules (DO / DON'T)

- **NEVER** branch on concrete plugin/shape/command names in the kernel:
  ```ts
  // ❌ FORBIDDEN in kernel
  if (shape.kind === 'box') { ... }
  switch (commandName) { case 'stats': ... case 'dir': ... }

  // ✅ REQUIRED: dispatch through extension registries
  const handler = this.attributeRegistry.resolve(shape, attr);
  const cmd = this.commandRegistry.get(commandName);
  ```
- **NEVER** hardcode plugin imports, module-name maps, or `switch` statements in the dynamic loader.
- **NEVER** call `node:fs` directly inside the `dir` command plugin. Depend on a `DirectoryReader` port; inject `FsDirectoryAdapter` at assembly time and a fake/stub in unit tests.
- **NEVER** use module-level mutable state (`let dirtyIds = new Set()`) in plugins or decorators; keep state in class instance fields.
- **NEVER** break `Shape` encapsulation inside `AttributeHandler`; mutate only via public domain methods.
- **ALWAYS** execute `AttributeHandler` edits as **one atomic undo/redo unit**; roll back both document and undo/redo history if a handler throws mid-execution, and **NEVER** fall back to default attribute handling after an error.
- **ALWAYS** preserve 100% Phase 1 backward compatibility when optional Phase 2 plugins are disabled.
- **NEVER** use `any`, `@ts-ignore`, `@ts-expect-error`, `as unknown as ...`, or `test.skip`.
- **NEVER** hand-write numbers in `docs/metrics/`; generate them via a committed script reading git history (`final` → `p2`).

## 5. Verbatim Output & Error Contracts

> **EXACT MATCH REQUIRED** — Do NOT paraphrase, add punctuation, or change spaces.

| Scenario | Exact Output (`VERBATIM`) |
|---|---|
| Unloaded command | `error: unknown command: <name>` |
| Undefined attribute | `error: unknown attribute: <attr>` |
| `dir` directory entry | `[DIR]  <name>` *(exactly **2 spaces** after `[DIR]`)* |
| `dir` file entry | `[FILE] <name>` *(1 space after `[FILE]`; dirs first, then files; ascending; include `.hidden`, exclude `.` and `..`)* |
| `dir` empty directory | `(empty directory)` |
| `dir` read failure | `error: cannot read directory: <path>` *(do not exit CLI)* |
| `stats` normal | `rect: 3  circle: 1  text: 2  (total 6, containers 2)` *(DFS first-seen order; `g` & `box` count as containers, root `svg` excluded)* |
| `stats` empty doc | `(total 0, containers 0)` |
| Loader: module missing | `error: plugin not found: <module>` |
| Loader: no default export | `error: plugin has no default export: <module>` |
| Loader: manifest mismatch | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| Loader: `activate` throws | `error: plugin failed to activate: <name> (<reason>)` |
| Loader: duplicate registration | `error: duplicate registration: <category>/<name>` |
| Loader: invalid config | `error: invalid plugin config` *(start with default built-ins)* |

- On **any** loader error: print error, **roll back all staged registrations** of the failing plugin, keep already-loaded plugins intact, and **continue starting the CLI**.
- Module exists on disk but fails to evaluate / missing its own dependency = activation/load failure, NOT `plugin not found`.
- Way A and Way B with identical plugin set/order/options/cwd MUST produce **byte-for-byte identical output**.

## 6. When to Stop & Ask

Stop and ask the user before proceeding if:
1. A plugin task appears to require modifying a frozen kernel interface or existing plugin.
2. An ADR decision is still open (handler conflict policy, malformed `box` reject vs downgrade, `modified-star` dirty & ancestor propagation).
3. A task requires destructive git ops, new npm dependencies, or touching `final`/`p2` tags.

## 7. Git, Living Rules & AI Audit Log

- Branches: `feat/<module>`, `refactor/<scope>`, `fix/<issue>`, `docs/<topic>`. Commits: `<type>(<scope>): <subject>`.
- **NEVER** mix kernel changes and new plugin additions in the same commit; **NEVER** `git push --force`.
- **Self-healing**: When a human corrects an AI mistake caused by missing rules, update this `AGENTS.md` in the same PR.
- **Course AI Log**: Append human-caught AI mistakes to `doc/ai-log.md`:
  ```markdown
  ### [YYYY-MM-DD] <Short Title> (Author: <Name>)
  - **AI original proposal/code**: ...
  - **Issue caught in review**: ...
  - **Fix & verification**: ...
  ```
