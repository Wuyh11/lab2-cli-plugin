import type { SvgDocument } from '../domain/SvgDocument.js';
import { HistoryEntry } from './HistoryEntry.js';
import type { EditOperation } from './operations/EditOperation.js';

export interface HistoryExecuteOptions {
  readonly coalesceKey?: string;
  readonly coalesceWindowMs?: number;
  readonly now?: number;
}

export interface HistoryTransition {
  readonly document: SvgDocument;
  readonly message: string;
  readonly affectedIds: ReadonlySet<string>;
  readonly revisionId: number;
}

export interface HistoryStats {
  readonly undoDepth: number;
  readonly redoDepth: number;
  readonly maxEntries: number;
  readonly revisionId: number;
  readonly totalRecordedOps: number;
}

export class CommandHistory {
  private undoEntries: HistoryEntry[] = [];
  private redoEntries: HistoryEntry[] = [];
  private locked = true;
  private nextRevision = 1;
  private currentRevision = 0;

  constructor(private readonly maxEntries = 500) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1) {
      throw new Error('history maxEntries must be a positive integer');
    }
  }

  get revisionId(): number { return this.currentRevision; }

  get stats(): HistoryStats {
    const opsCount = [...this.undoEntries, ...this.redoEntries].reduce((sum, entry) => sum + entry.ops.length, 0);
    return {
      undoDepth: this.undoEntries.length,
      redoDepth: this.redoEntries.length,
      maxEntries: this.maxEntries,
      revisionId: this.currentRevision,
      totalRecordedOps: opsCount,
    };
  }

  execute(
    operation: EditOperation,
    document: SvgDocument,
    options: HistoryExecuteOptions = {},
  ): HistoryTransition {
    const tx = document.runTransaction(() => operation.execute(document));
    const commandName = operation.constructor.name.replace(/(?:Command|Operation)$/, '').toLowerCase();
    const beforeRevision = this.currentRevision;
    const afterRevision = this.nextRevision++;
    this.currentRevision = afterRevision;
    const timestamp = options.now ?? Date.now();
    const top = this.undoEntries[this.undoEntries.length - 1];
    const windowMs = options.coalesceWindowMs ?? 300;
    const canCoalesce = Boolean(
      options.coalesceKey
      && this.redoEntries.length === 0
      && top
      && top.coalesceKey === options.coalesceKey
      && timestamp >= top.timestamp
      && timestamp - top.timestamp <= windowMs,
    );

    if (canCoalesce && top) {
      this.undoEntries[this.undoEntries.length - 1] = top.coalesce(tx.ops, afterRevision, tx.result, timestamp);
    } else {
      this.undoEntries.push(
        new HistoryEntry(commandName, tx.ops, beforeRevision, afterRevision, tx.result, options.coalesceKey, timestamp),
      );
      if (this.undoEntries.length > this.maxEntries) this.undoEntries.shift();
    }
    this.redoEntries = [];
    this.locked = false;
    return { document, message: tx.result, affectedIds: tx.affectedIds, revisionId: afterRevision };
  }

  barrier(): number {
    this.undoEntries = [];
    this.redoEntries = [];
    this.locked = true;
    this.currentRevision = this.nextRevision++;
    return this.currentRevision;
  }

  undo(document: SvgDocument): HistoryTransition {
    this.ensureUnlocked();
    const entry = this.undoEntries.pop();
    if (!entry) throw new Error('nothing to undo');
    const affectedIds = document.invertPatches(entry.ops);
    this.redoEntries.push(entry);
    this.currentRevision = entry.beforeRevisionId;
    return {
      document,
      message: `undone ${entry.commandName}: ${entry.message}`,
      affectedIds,
      revisionId: this.currentRevision,
    };
  }

  redo(document: SvgDocument): HistoryTransition {
    this.ensureUnlocked();
    const entry = this.redoEntries.pop();
    if (!entry) throw new Error('nothing to redo');
    const affectedIds = document.applyPatches(entry.ops);
    this.undoEntries.push(entry);
    this.currentRevision = entry.afterRevisionId;
    return {
      document,
      message: `redone: ${entry.message}`,
      affectedIds,
      revisionId: this.currentRevision,
    };
  }

  private ensureUnlocked(): void {
    if (this.locked) throw new Error('undo not allowed after io command');
  }
}
