import type { PatchOp } from './PatchOp.js';

/** Mutable indirection shared by a document and its shapes for O(1) transaction entry/exit. */
export interface RecorderRef {
  current?: ChangeRecorder;
}

/** Instance-scoped journal recorder for atomic transactions and O(k) rollback/replay. */
export class ChangeRecorder {
  private readonly ops: PatchOp[] = [];
  private paused = false;

  record(op: PatchOp): void {
    if (!this.paused) this.ops.push(op);
  }

  runPaused<T>(action: () => T): T {
    const previous = this.paused;
    this.paused = true;
    try {
      return action();
    } finally {
      this.paused = previous;
    }
  }

  rollback(): void {
    this.runPaused(() => {
      for (let index = this.ops.length - 1; index >= 0; index--) {
        this.ops[index]!.invert();
      }
    });
    this.ops.length = 0;
  }

  commit(): readonly PatchOp[] {
    return [...this.ops];
  }

  replayForward(ops: readonly PatchOp[]): void {
    this.runPaused(() => {
      for (const op of ops) op.apply();
    });
  }

  replayBackward(ops: readonly PatchOp[]): void {
    this.runPaused(() => {
      for (let index = ops.length - 1; index >= 0; index--) {
        ops[index]!.invert();
      }
    });
  }
}
