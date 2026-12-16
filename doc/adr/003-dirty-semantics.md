# ADR 003: Tree dirty semantics

## Decision

Dirty means the current document content differs from the last successful `save`, or from the document established by `init` or `read`. It is based on content, not edit history. An `undo` that restores the save point clears `*`; `redo` restores it. A newly created node receives `*` immediately. A failed save leaves the save point unchanged.

Each node's comparison includes its kind, tag, id, attributes, text and ordered descendants. Thus changing a child marks that child and all ancestor container lines, including the root `svg`. Changes to canvas dimensions also mark `svg`. Removing a node marks its surviving ancestors. Reordering children marks the affected container.

Multiple labels are joined with one space in decorator registration order. Register `box-type-label` before `modified-star` to render `(box) *` on a dirty box. Each plugin returns only its own label and can be enabled independently. With no decorators, the formatter emits the original tree bytes.
