import type { PatchOp } from '../domain/PatchOp.js';

export class HistoryEntry {
  constructor(
    readonly commandName: string,
    readonly ops: readonly PatchOp[],
    readonly beforeRevisionId: number,
    readonly afterRevisionId: number,
    readonly message: string,
    readonly coalesceKey?: string,
    readonly timestamp = Date.now(),
  ) {}

  coalesce(
    additionalOps: readonly PatchOp[],
    afterRevisionId: number,
    message: string,
    timestamp: number,
  ): HistoryEntry {
    return new HistoryEntry(
      this.commandName,
      [...this.ops, ...additionalOps],
      this.beforeRevisionId,
      afterRevisionId,
      message,
      this.coalesceKey,
      timestamp,
    );
  }
}
