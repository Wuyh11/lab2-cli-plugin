import type { Group } from '../domain/Group.js';
import type { Shape } from '../domain/Shape.js';

export interface ShapeDecodeContext {
  readonly id: string;
  readonly tag: string;
  readonly dataKind?: string;
  readonly attributes: ReadonlyMap<string, string>;
  readonly children: readonly Shape[];
  readonly textContent?: string;
  readonly warnings: string[];
  readonly createFallbackGroup: () => Group;
}

export interface ShapeProvider {
  /** Unique shape type identifier used in `create <name> ...` and plugin `contributes.shapes`. */
  readonly name: string;
  /** SVG XML element tag associated with this shape (e.g. 'rect', 'g'). */
  readonly tag: string;
  /** Optional `data-kind` marker for composite shapes serialized on an existing SVG tag (e.g. 'box' on `<g>`). */
  readonly dataKind?: string;
  /** Construct an empty shape instance for XML deserialization. */
  createEmpty(id: string): Shape;
  /** Construct a shape from CLI `create <type> <id> [params...]` arguments. */
  create(id: string, params: readonly string[]): Shape;
  /** Optional custom XML deserialization hook for composite shapes (supports reject or warn-and-downgrade). */
  deserialize?(context: ShapeDecodeContext): Shape;
  /** Optional custom creation message returned by the `create` command. */
  formatCreated?(shape: Shape, parentId?: string): string;
}
