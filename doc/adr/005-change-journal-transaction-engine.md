# ADR-005: Enterprise Change-Journal Transaction Engine, $O(1)$ Indexing & Plugin Fault Isolation

- **Status**: Accepted (`v3` / `p3` target on `feat/enterprise-engine`; `final` and `p2` tags remain frozen)
- **Date**: 2026-12-29
- **Context**: Phase 2 (`p2`) established a clean 3-layer microkernel (`kernel` / `plugins` / `assembly`) with 4 extension points, but retained a full-document deep-clone (`SvgDocument.clone()`) snapshot strategy for undo/redo, $O(N)$ linear tree scans for `find()`/`parentOf()`, unbounded history memory, full-subtree `JSON.stringify` hashing on every `tree()` call in `ModifiedStarDecorator`, and unguarded decorator hooks.

---

## 1. Problems Addressed

| Bottleneck in `p2` | Complexity / Risk in `p2` | Enterprise Target (`v3`) |
|---|---|---|
| Undo/Redo full-tree snapshots | $O(N)$ time & $O(M \cdot N)$ memory per edit ($M$ steps, $N$ shapes) | **$O(k)$ invertible Change-Journal (`PatchOp`)** ($k$ = touched properties/nodes) |
| Transaction rollback (`draft = doc.clone()`) | $O(N)$ clone even before every single edit | **$O(1)$ transaction entry** (`RecorderRef`) + **$O(k)$ in-place rollback** on throw |
| `SvgDocument.find()` / `parentOf()` / `size` | $O(N)$ DFS traversal per lookup | **$O(1)$ dual index** (`idIndex`, `parentIndex`) |
| `CommandHistory` growth & rapid edits | Unbounded memory; burst edits flood undo stack | **Bounded ring cap (`maxEntries = 500`)** + **time-window `coalesceKey` merging** + `HistoryStats` |
| `ModifiedStarDecorator` dirty tracking | $O(N^2)$ worst-case recursive `JSON.stringify` on every `tree()` render | **$O(1)$ `revisionId` clean fast-path** + incremental bottom-up dirty propagation + **$O(1)$ `Set.has()`** render |
| `TreeDecorator` plugin exceptions | Single buggy decorator crashes `Editor` / `DocumentFormatter` | **Error boundary + Circuit Breaker** (`maxConsecutiveFailures = 3`, `DecoratorDiagnostic`) |
| Inspection plugins receiving mutable document | `stats` called mutable `editor.getDocument()` | **ISP `ReadOnlyDocumentView`** via `editor.getReadOnlyDocument()` + class-based `StatsCommand` / `DirCommand` |

---

## 2. Key Architectural Decisions

### 2.1 Transparent Domain-Level Change-Journal (`PatchOp` + `ChangeRecorder` + `RecorderRef`)
- **Decision**: Record atomic, invertible `PatchOp` closures (`setAttr`, `setText`, `insert`, `remove`, `reorder`, `resize`) inside `Shape` and `SvgDocument` mutation primitives, routed through a single shared `RecorderRef` (`{ current?: ChangeRecorder }`) per document.
- **Why**:
  1. **Zero plugin burden (OCP preserved)**: Existing and future `AttributeHandler` / `ShapeProvider` plugins keep calling public domain methods (`shape.set(...)`, `document.add(...)`) and automatically receive atomic transaction rollback and $O(k)$ undo/redo without writing manual inverse commands.
  2. **$O(1)$ transaction entry/exit**: Because every indexed shape shares the document's `RecorderRef` (bound once on `indexSubtree`, cleared on `unindexSubtree`), entering and exiting `document.runTransaction()` does not walk the tree.
  3. **In-place atomic rollback**: If any operation throws mid-transaction (e.g., numeric overflow in `scale`, or partial failure inside an `AttributeHandler`), `ChangeRecorder.rollback()` replays recorded `PatchOp.invert()` in LIFO order while recording is paused, restoring exact pre-transaction state without mutating history stacks or falling back to default handlers.

### 2.2 $O(1)$ Document Dual Indexing (`idIndex` & `parentIndex`)
- **Decision**: `SvgDocument` maintains `idIndex: Map<string, Shape>` and `parentIndex: Map<Shape, Group>`, updated strictly inside `indexSubtree` / `unindexSubtree` (and mirrored symmetrically in `insert`/`remove` `PatchOp.apply` & `PatchOp.invert`).
- **Invariant for `group()` / `ungroup()`**: Intermediate attachments to unmounted containers use `indexed = false`; mounting/unmounting the group into the live tree uses `indexed = true`. Forward and reverse patch replay therefore keep both indices 100% consistent with tree structure.

### 2.3 Bounded, Coalescing `CommandHistory` with Monotonic `revisionId`
- **Decision**:
  - Single-chain undo/redo stacks storing lightweight `HistoryEntry` objects (`ops: readonly PatchOp[]`, `beforeRevisionId`, `afterRevisionId`, `coalesceKey`, `timestamp`).
  - Default cap `maxEntries = 500` (configurable, validated positive integer); oldest entry evicted when exceeded.
  - Consecutive edits sharing the same `coalesceKey` within `coalesceWindowMs` (default 300ms) while `redoEntries` is empty merge into a single `HistoryEntry`, preserving `beforeRevisionId` and concatenating `ops`.
  - Document barriers (`init`, `read`, `save`, `canvas`) clear history and advance `revisionId`; `undo`/`redo` restore exact `beforeRevisionId` / `afterRevisionId`.

### 2.4 `TreeDecoratorRegistry` Fault Isolation & Circuit Breaker
- **Decision**: Every decorator hook (`decorateRoot`, `decorateShape`, `onDocumentEvent`) executes inside `invokeSafe()`. Consecutive exceptions increment a per-decorator counter and append a `DecoratorDiagnostic` entry. Once a decorator reaches `maxConsecutiveFailures` (default 3), its circuit breaker trips and subsequent invocations are bypassed without affecting sibling decorators or host commands.

### 2.5 Incremental `ModifiedStarDecorator`
- **Decision**:
  - `DocumentEvent` carries optional `revisionId` and `affectedIds` (expanded to include all ancestors and `''` root).
  - Returning via `undo`/`redo` to `savedRevisionId` clears all dirty sets in $O(1)$.
  - Other mutations recompute only the affected nodes and their ancestors in descending depth order using shallow signatures (`[kind, tag, id, attrs, textContent, childIds]`), preserving exact equivalence with full subtree hashing (including manual revert to saved values and `canvas` resize revert) while making `decorateRoot` and `decorateShape` $O(1)$.

### 2.6 Interface Segregation (`ReadOnlyDocumentView`) & Class-Based Command Plugins
- **Decision**: Expose `ReadOnlyDocumentView` from `src/kernel/domain/ReadOnlyDocumentView.ts` and `CommandEditorFacade.getReadOnlyDocument()`. Refactor `plugins/command-stats` and `plugins/command-dir` into `StatsCommand` and `DirCommand` classes (`StatsCommand` queries `getReadOnlyDocument()`), maintaining the single-class-per-file architecture rule and strict `node:fs` isolation in `command-dir`.

---

## 3. Compatibility & Layer Integrity
- All Phase 1 & Phase 2 CLI commands, verbatim outputs, error messages, and Way A / Way B dual-assembly byte parity remain 100% intact.
- Strict three-layer dependency boundaries (`kernel` ← `plugins`, `kernel` ← `assembly`), single-class-per-file, and zero `switch (` statements continue to pass `tests/architecture.test.ts`.
