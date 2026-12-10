import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class FrontOperation extends EditOperation {
  constructor(private readonly id: string) { super(); }
  execute(document: SvgDocument): string {
    document.reorder(this.id, true);
    return `${document.find(this.id).tag}#${this.id} moved to front`;
  }
}
