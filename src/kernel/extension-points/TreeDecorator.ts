import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';

export type DocumentEventType = 'init' | 'read' | 'save' | 'canvas' | 'edit' | 'undo' | 'redo';

export interface DocumentEvent {
  readonly type: DocumentEventType;
  readonly document: SvgDocument;
  readonly previousDocument?: SvgDocument;
  /** Monotonic content revision identifier (restored accurately on undo/redo for O(1) clean checks). */
  readonly revisionId?: number;
  /** Incremental set of shape IDs (including ancestors and '' for root) touched by this transition. */
  readonly affectedIds?: ReadonlySet<string>;
}

export interface TreeDecorationContext {
  readonly document: SvgDocument;
}

export interface TreeDecorator {
  /** Stable registration name used in `contributes.decorators` and duplicate detection. */
  readonly name: string;
  /** Optional line-end label for the root `svg (wxh)` line. */
  decorateRoot?(document: SvgDocument): string | undefined;
  /** Optional line-end label for a shape node line. */
  decorateShape?(shape: Shape, context: TreeDecorationContext): string | undefined;
  /** Optional lifecycle notification for stateful decorators (all state MUST live in instance fields). */
  onDocumentEvent?(event: DocumentEvent): void;
}
