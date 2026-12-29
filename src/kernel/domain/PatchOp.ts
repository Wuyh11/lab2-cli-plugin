export type PatchOpKind = 'setAttr' | 'setText' | 'insert' | 'remove' | 'reorder' | 'resize';

export interface PatchOp {
  readonly kind: PatchOpKind;
  readonly affectedIds: readonly string[];
  apply(): void;
  invert(): void;
}
