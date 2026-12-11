import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class ScaleOperation extends EditOperation {
  constructor(private readonly id: string, private readonly factor: number) { super(); }
  execute(document: SvgDocument): string {
    const shape = document.find(this.id);
    shape.scale(this.factor);
    return `${shape.kind}#${shape.id} scaled by ${this.factor}`;
  }
}
