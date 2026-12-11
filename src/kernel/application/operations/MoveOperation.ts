import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class MoveOperation extends EditOperation {
  constructor(private readonly id: string, private readonly dx: number, private readonly dy: number) { super(); }
  execute(document: SvgDocument): string {
    const shape = document.find(this.id);
    shape.move(this.dx, this.dy);
    return `${shape.kind}#${shape.id} moved by (${this.dx},${this.dy})`;
  }
}
