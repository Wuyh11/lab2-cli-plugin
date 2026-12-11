import type { SvgDocument } from '../../domain/SvgDocument.js';
import { EditOperation } from './EditOperation.js';

export class UngroupOperation extends EditOperation {
  constructor(private readonly id: string) { super(); }
  execute(document: SvgDocument): string {
    document.ungroup(this.id);
    return `g#${this.id} ungrouped`;
  }
}
