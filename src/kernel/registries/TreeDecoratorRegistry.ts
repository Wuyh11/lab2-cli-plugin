import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { DocumentEvent, TreeDecorator } from '../extension-points/TreeDecorator.js';
import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';

export class TreeDecoratorRegistry {
  private readonly decorators = new Map<string, TreeDecorator>();

  register(decorator: TreeDecorator): void {
    if (!decorator.name.trim()) throw new Error('invalid tree decorator name');
    if (this.decorators.has(decorator.name)) {
      throw new DuplicateRegistrationError('decorators', decorator.name);
    }
    this.decorators.set(decorator.name, decorator);
  }

  unregister(name: string): boolean {
    return this.decorators.delete(name);
  }

  has(name: string): boolean {
    return this.decorators.has(name);
  }

  list(): readonly TreeDecorator[] {
    return [...this.decorators.values()];
  }

  decorateRoot(document: SvgDocument): readonly string[] {
    const labels: string[] = [];
    for (const decorator of this.decorators.values()) {
      const label = decorator.decorateRoot?.(document)?.trim();
      if (label) labels.push(label);
    }
    return labels;
  }

  decorateShape(shape: Shape, document: SvgDocument): readonly string[] {
    const labels: string[] = [];
    const context = { document };
    for (const decorator of this.decorators.values()) {
      const label = decorator.decorateShape?.(shape, context)?.trim();
      if (label) labels.push(label);
    }
    return labels;
  }

  notify(event: DocumentEvent): void {
    for (const decorator of this.decorators.values()) {
      decorator.onDocumentEvent?.(event);
    }
  }
}
