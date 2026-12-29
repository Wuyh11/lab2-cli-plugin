import type { Group } from './Group.js';
import type { Shape } from './Shape.js';

/** Read-only projection of SvgDocument for ISP-compliant inspection commands (e.g. stats, show). */
export interface ReadOnlyDocumentView {
  readonly width: number;
  readonly height: number;
  readonly size: number;
  readonly children: readonly Shape[];
  find(id: string): Shape;
  tryFind(id: string): Shape | undefined;
  parentOf(shape: Shape): Group;
  flatten(): readonly Shape[];
}
