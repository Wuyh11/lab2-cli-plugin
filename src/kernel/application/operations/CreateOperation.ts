import type { SvgDocument } from '../../domain/SvgDocument.js';
import type { ShapeRegistry } from '../../registries/ShapeRegistry.js';
import { EditOperation } from './EditOperation.js';

export class CreateOperation extends EditOperation {
  constructor(
    private readonly shapes: ShapeRegistry,
    private readonly type: string,
    private readonly id: string,
    private readonly params: readonly string[],
    private readonly parent?: string,
  ) { super(); }

  execute(document: SvgDocument): string {
    const shape = this.shapes.create(this.type, this.id, this.params);
    document.add(shape, this.parent);
    return this.shapes.formatCreated(this.type, shape, this.parent);
  }
}
