import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class AddToOperation extends EditOperation {
  constructor(private readonly group: string, private readonly id: string) { super(); }
  execute(document: SvgDocument): string {
    document.addTo(this.group, this.id);
    return `${document.find(this.id).tag}#${this.id} added to g#${this.group}`;
  }
}
