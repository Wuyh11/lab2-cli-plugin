import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import { TreeDecoratorRegistry } from '../registries/TreeDecoratorRegistry.js';

export class DocumentFormatter {
  constructor(private readonly decorators: TreeDecoratorRegistry = new TreeDecoratorRegistry()) {}

  tree(document: SvgDocument, id?: string): string {
    if (id !== undefined) {
      const shape = document.find(id);
      return [this.decoratedShapeLine(shape, document), ...this.branches(shape.children, '', document)].join('\n');
    }
    const rootLabels = this.decorators.decorateRoot(document);
    const rootSuffix = rootLabels.length ? ` ${rootLabels.join(' ')}` : '';
    return [`svg (${document.width}x${document.height})${rootSuffix}`, ...this.branches(document.children, '', document)].join('\n');
  }

  show(document: SvgDocument, id: string): string {
    const shape = document.find(id);
    const parent = document.parentOf(shape);
    const attrs = [...shape.getAttributes()].map(([key, value]) => `${key}=${this.safe(value)}`);
    if (shape.textContent !== undefined) attrs.push(`text=${JSON.stringify(shape.textContent)}`);
    if (shape.isContainer) attrs.push(`children=${shape.children.length}`);
    return `${shape.tag}#${shape.id}  parent=${parent.id ? `g#${parent.id}` : 'svg'}\n  ${attrs.join(' ')}`;
  }

  private decoratedShapeLine(shape: Shape, document: SvgDocument): string {
    const labels = this.decorators.decorateShape(shape, document);
    const suffix = labels.length ? ` ${labels.join(' ')}` : '';
    return `${this.summary(shape)}${suffix}`;
  }

  private summary(shape: Shape): string {
    const attrs = [...shape.getAttributes()].map(([key, value]) => `${key === 'width' ? 'w' : key === 'height' ? 'h' : key}=${this.safe(value)}`);
    if (shape.textContent !== undefined) attrs.push(JSON.stringify(shape.textContent));
    return `${shape.tag}#${shape.id}${attrs.length ? `  ${attrs.join(' ')}` : ''}`;
  }

  private safe(value: string): string {
    return /[\s\x00-\x1f]/u.test(value) ? JSON.stringify(value) : value;
  }

  private branches(shapes: readonly Shape[], prefix: string, document: SvgDocument): string[] {
    return shapes.flatMap((shape, index) => {
      const last = index === shapes.length - 1;
      return [
        `${prefix}${last ? '└── ' : '├── '}${this.decoratedShapeLine(shape, document)}`,
        ...this.branches(shape.children, `${prefix}${last ? '    ' : '│   '}`, document),
      ];
    });
  }
}
