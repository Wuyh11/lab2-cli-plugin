import type { Shape } from '../../src/kernel/domain/Shape.js';
import type { ShapeDecodeContext, ShapeProvider } from '../../src/kernel/extension-points/ShapeProvider.js';
import { BoxPart } from './BoxPart.js';
import { BoxShape } from './BoxShape.js';

export class BoxShapeProvider implements ShapeProvider {
  readonly name = 'box';
  readonly tag = 'g';
  readonly dataKind = 'box';

  createEmpty(id: string): BoxShape {
    return this.create(id, ['0', '0', '0', '0', '']);
  }

  create(id: string, params: readonly string[]): BoxShape {
    if (params.length !== 5) {
      throw new Error('usage: create box <id> <x> <y> <w> <h> "<label>" [in <containerId>]');
    }
    const rect = new BoxPart(`${id}-rect`, 'rect');
    ['x', 'y', 'width', 'height'].forEach((key, index) => rect.set(key, params[index]!));
    rect.set('fill', '#4a90d9');

    // Phase 1 §4.4 uses a 20-unit inset and a 5-unit baseline offset.
    const x = Number(rect.getAttribute('x'));
    const y = Number(rect.getAttribute('y'));
    const width = Number(rect.getAttribute('width'));
    const height = Number(rect.getAttribute('height'));
    const label = new BoxPart(`${id}-label`, 'text');
    label.set('x', String(x + Math.min(20, width / 2)));
    label.set('y', String(y + height / 2 + Math.min(5, height / 2)));
    label.set('text', params[4]!);
    return BoxShape.fromChildren(id, [rect, label]);
  }

  deserialize(context: ShapeDecodeContext): BoxShape {
    const box = BoxShape.fromChildren(context.id, context.children);
    for (const [key, value] of context.attributes) {
      if (key !== 'data-kind') box.importAttribute(key, value);
    }
    return box;
  }

  formatCreated(shape: Shape, parentId?: string): string {
    const id = shape.id;
    const parent = parentId === undefined ? '' : ` in g#${parentId}`;
    return `box#${id} created (g#${id} + rect#${id}-rect + text#${id}-label)${parent}`;
  }
}
