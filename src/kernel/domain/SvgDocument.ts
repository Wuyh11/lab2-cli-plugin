import { ChangeRecorder, type RecorderRef } from './ChangeRecorder.js';
import { Group } from './Group.js';
import type { PatchOp } from './PatchOp.js';
import type { ReadOnlyDocumentView } from './ReadOnlyDocumentView.js';
import { Shape } from './Shape.js';

export interface DocumentTransactionResult<T> {
  readonly result: T;
  readonly ops: readonly PatchOp[];
  readonly affectedIds: ReadonlySet<string>;
}

export class SvgDocument implements ReadOnlyDocumentView {
  private root = new Group('', true);
  private canvasWidth = 800;
  private canvasHeight = 600;
  private readonly idIndex = new Map<string, Shape>();
  private readonly parentIndex = new Map<Shape, Group>();
  private readonly recorderRef: RecorderRef = {};

  constructor(width = 800, height = 600) {
    this.root.bindRecorderRef(this.recorderRef);
    this.resize(width, height);
  }
  get width(): number { return this.canvasWidth; }
  get height(): number { return this.canvasHeight; }
  get children(): readonly Shape[] { return this.root.children; }
  get size(): number { return this.idIndex.size; }

  /** Execute a mutation closure inside an O(k) invertible transaction; rolls back completely on throw. */
  runTransaction<T>(action: () => T): DocumentTransactionResult<T> {
    const recorder = new ChangeRecorder();
    const previousRecorder = this.recorderRef.current;
    this.recorderRef.current = recorder;
    try {
      const result = action();
      const ops = recorder.commit();
      const affectedIds = this.expandAffectedIds(ops);
      return { result, ops, affectedIds };
    } catch (error) {
      recorder.rollback();
      throw error;
    } finally {
      this.recorderRef.current = previousRecorder;
    }
  }

  /** Replay a committed transaction's PatchOps forward (used by Redo). */
  applyPatches(ops: readonly PatchOp[]): ReadonlySet<string> {
    const previousRecorder = this.recorderRef.current;
    this.recorderRef.current = undefined;
    try {
      const replay = new ChangeRecorder();
      replay.replayForward(ops);
      return this.expandAffectedIds(ops);
    } finally {
      this.recorderRef.current = previousRecorder;
    }
  }

  /** Replay a committed transaction's PatchOps in reverse (used by Undo). */
  invertPatches(ops: readonly PatchOp[]): ReadonlySet<string> {
    const previousRecorder = this.recorderRef.current;
    this.recorderRef.current = undefined;
    try {
      const replay = new ChangeRecorder();
      replay.replayBackward(ops);
      return this.expandAffectedIds(ops);
    } finally {
      this.recorderRef.current = previousRecorder;
    }
  }

  resize(width: number, height: number): void {
    if (![width, height].every(value => Number.isFinite(value) && value > 0)) {
      throw new Error('canvas dimensions must be positive');
    }
    const prevWidth = this.canvasWidth;
    const prevHeight = this.canvasHeight;
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.recorderRef.current?.record({
      kind: 'resize',
      affectedIds: [''],
      apply: () => { this.canvasWidth = width; this.canvasHeight = height; },
      invert: () => { this.canvasWidth = prevWidth; this.canvasHeight = prevHeight; },
    });
  }

  find(id: string): Shape {
    const shape = this.idIndex.get(id);
    if (!shape) throw new Error(`no such shape: ${id}`);
    return shape;
  }

  tryFind(id: string): Shape | undefined {
    return this.idIndex.get(id);
  }

  container(id?: string): Group {
    if (id === undefined) return this.root;
    const shape = this.idIndex.get(id);
    if (!shape) throw new Error(`no such container: ${id}`);
    if (!(shape instanceof Group)) throw new Error(`not a container: ${id}`);
    return shape;
  }

  parentOf(shape: Shape): Group {
    const parent = this.parentIndex.get(shape);
    if (!parent) throw new Error(`no such shape: ${shape.id}`);
    return parent;
  }

  add(shape: Shape, containerId?: string): void {
    const seen = new Set<string>();
    for (const item of this.subtree(shape)) {
      if (this.idIndex.has(item.id) || seen.has(item.id)) throw new Error(`id already exists: ${item.id}`);
      seen.add(item.id);
    }
    const target = this.container(containerId);
    this.insertInto(target, shape, target.children.length, true);
  }

  delete(id: string): void {
    const shape = this.find(id);
    this.removeFrom(this.parentOf(shape), shape, false, true);
  }

  group(id: string, selectedIds: readonly string[]): void {
    if (this.idIndex.has(id)) throw new Error(`id already exists: ${id}`);
    if (!selectedIds.length) throw new Error('group requires at least one shape');
    if (new Set(selectedIds).size !== selectedIds.length) throw new Error('duplicate group member');
    const selected = selectedIds.map(item => this.find(item));
    for (const item of selected) {
      if (item instanceof Group && selected.some(other => other !== item && item.contains(other))) {
        throw new Error(`cannot group a container into its own descendant: ${item.id}`);
      }
    }
    const ordered = this.flatten().filter(item => selected.includes(item));
    const parents = ordered.map(item => this.parentOf(item));
    const sameParent = parents.every(parent => parent === parents[0]);
    const target = sameParent ? parents[0]! : this.root;
    const index = sameParent ? target.children.indexOf(ordered[0]!) :
      target.children.findIndex(item => selected.includes(item));
    const group = new Group(id);
    for (const item of ordered) {
      this.removeFrom(this.parentOf(item), item, false, true);
      this.insertInto(group, item, group.children.length, false);
    }
    this.insertInto(target, group, index < 0 ? target.children.length : index, true);
  }

  ungroup(id: string): void {
    const group = this.container(id);
    if (!group.canUngroup()) throw new Error(`cannot ungroup composite shape: ${id}`);
    const parent = this.parentOf(group);
    if (parent === this.root) throw new Error(`cannot ungroup top-level container: ${id}`);
    const index = this.removeFrom(parent, group, false, true);
    for (const [offset, child] of [...group.children].entries()) {
      this.removeFrom(group, child, true, false);
      this.insertInto(parent, child, index + offset, true);
    }
  }

  addTo(groupId: string, id: string): void {
    const target = this.container(groupId);
    const shape = this.find(id);
    if (shape === target || (shape instanceof Group && shape.contains(target))) {
      throw new Error(`cannot group a container into its own descendant: ${id}`);
    }
    this.removeFrom(this.parentOf(shape), shape, false, true);
    this.insertInto(target, shape, target.children.length, true);
  }

  reorder(id: string, front: boolean): void {
    const shape = this.find(id);
    const parent = this.parentOf(shape);
    const fromIndex = parent.children.indexOf(shape);
    const toIndex = front ? parent.children.length - 1 : 0;
    if (fromIndex === toIndex) return;
    parent.remove(shape, true);
    parent.insert(shape, toIndex);
    this.recorderRef.current?.record({
      kind: 'reorder',
      affectedIds: this.lineageOf(parent, shape),
      apply: () => { parent.remove(shape, true); parent.insert(shape, toIndex); },
      invert: () => { parent.remove(shape, true); parent.insert(shape, fromIndex); },
    });
  }

  clone(): SvgDocument {
    const copy = new SvgDocument(this.width, this.height);
    copy.root = this.root.clone();
    copy.rebuildIndex();
    return copy;
  }

  flatten(): readonly Shape[] { return this.root.children.flatMap(item => this.subtree(item)); }

  private insertInto(parent: Group, shape: Shape, index: number, indexed: boolean): void {
    parent.insert(shape, index);
    if (indexed) this.indexSubtree(shape, parent);
    const affectedIds = this.lineageOf(parent, shape);
    this.recorderRef.current?.record({
      kind: 'insert',
      affectedIds,
      apply: () => {
        parent.insert(shape, index);
        if (indexed) this.indexSubtree(shape, parent);
      },
      invert: () => {
        parent.remove(shape, true);
        if (indexed) this.unindexSubtree(shape);
      },
    });
  }

  private removeFrom(parent: Group, shape: Shape, forReorder: boolean, indexed: boolean): number {
    const affectedIds = this.lineageOf(parent, shape);
    const index = parent.remove(shape, forReorder);
    if (indexed) this.unindexSubtree(shape);
    this.recorderRef.current?.record({
      kind: 'remove',
      affectedIds,
      apply: () => {
        parent.remove(shape, true);
        if (indexed) this.unindexSubtree(shape);
      },
      invert: () => {
        parent.insert(shape, index);
        if (indexed) this.indexSubtree(shape, parent);
      },
    });
    return index;
  }

  private indexSubtree(shape: Shape, parent: Group): void {
    this.idIndex.set(shape.id, shape);
    this.parentIndex.set(shape, parent);
    shape.bindRecorderRef(this.recorderRef);
    if (shape instanceof Group) {
      for (const child of shape.children) this.indexSubtree(child, shape);
    }
  }

  private unindexSubtree(shape: Shape): void {
    this.idIndex.delete(shape.id);
    this.parentIndex.delete(shape);
    shape.bindRecorderRef(undefined);
    if (shape instanceof Group) {
      for (const child of shape.children) this.unindexSubtree(child);
    }
  }

  private rebuildIndex(): void {
    this.idIndex.clear();
    this.parentIndex.clear();
    this.root.bindRecorderRef(this.recorderRef);
    for (const child of this.root.children) this.indexSubtree(child, this.root);
  }

  private lineageOf(parent: Group, shape: Shape): string[] {
    const ids: string[] = [];
    for (const item of this.subtree(shape)) ids.push(item.id);
    let cursor: Group | undefined = parent;
    while (cursor) {
      ids.push(cursor.id);
      cursor = cursor === this.root ? undefined : this.parentIndex.get(cursor);
    }
    return ids;
  }

  private expandAffectedIds(ops: readonly PatchOp[]): ReadonlySet<string> {
    const result = new Set<string>();
    for (const op of ops) {
      for (const id of op.affectedIds) {
        result.add(id);
        let cursor = id ? this.idIndex.get(id) : undefined;
        while (cursor) {
          const parent = this.parentIndex.get(cursor);
          if (!parent) break;
          result.add(parent.id);
          cursor = parent === this.root ? undefined : parent;
        }
      }
    }
    if (ops.length > 0) result.add('');
    return result;
  }

  private subtree(shape: Shape): Shape[] { return [shape, ...shape.children.flatMap(child => this.subtree(child))]; }
}
