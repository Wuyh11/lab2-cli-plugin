import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';

export interface AttributeHandlerContext {
  readonly document: SvgDocument;
  readonly shape: Shape;
}

export type AttributeConflictPolicy = 'priority' | 'reject' | 'chain';

export interface AttributeHandler {
  /** Stable registration name used in `contributes.attributes` and duplicate detection. */
  readonly name: string;
  /** Priority for conflict resolution when policy is 'priority' (higher wins; default 0). */
  readonly priority?: number;
  /** Pure predicate checking whether this handler handles `(shapeId, attr)`. Must not mutate state. */
  handles(shapeId: string, attr: string, context: AttributeHandlerContext): boolean;
  /** Execute the attribute update via public domain APIs; optional return string overrides CLI message. */
  apply(shapeId: string, attr: string, value: string, context: AttributeHandlerContext): string | void;
}
