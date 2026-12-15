import type { Shape } from '../../src/kernel/domain/Shape.js';
import type { SvgDocument } from '../../src/kernel/domain/SvgDocument.js';
import type { DocumentEvent, TreeDecorator } from '../../src/kernel/extension-points/TreeDecorator.js';

export class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  private saved = new Map<string, string>();
  private savedRoot = '';

  onDocumentEvent(event: DocumentEvent): void {
    if (event.type !== 'init' && event.type !== 'read' && event.type !== 'save') return;
    this.saved = new Map(event.document.flatten().map(shape => [shape.id, this.signature(shape)]));
    this.savedRoot = this.rootSignature(event.document);
  }

  decorateRoot(document: SvgDocument): string | undefined {
    return this.rootSignature(document) === this.savedRoot ? undefined : '*';
  }

  decorateShape(shape: Shape): string | undefined {
    return this.signature(shape) === this.saved.get(shape.id) ? undefined : '*';
  }

  private rootSignature(document: SvgDocument): string {
    return JSON.stringify([document.width, document.height, document.children.map(shape => this.signature(shape))]);
  }

  private signature(shape: Shape): string {
    return JSON.stringify([shape.kind, shape.tag, shape.id, [...shape.getAttributes()], shape.textContent,
      shape.children.map(child => this.signature(child))]);
  }
}
