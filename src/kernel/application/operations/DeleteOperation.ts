import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class DeleteOperation extends EditOperation {
  constructor(private readonly id: string) { super(); }
  execute(document: SvgDocument): string {
    const tag = document.find(this.id).tag;
    document.delete(this.id);
    return `${tag}#${this.id} deleted`;
  }
}
