import type { Shape } from '../../src/kernel/domain/Shape.js';
import type { TreeDecorator } from '../../src/kernel/extension-points/TreeDecorator.js';

export class BoxTypeLabelDecorator implements TreeDecorator {
  readonly name = 'box-type-label';
  decorateShape(shape: Shape): string | undefined {
    return shape.isContainer && shape.kind === 'box' ? '(box)' : undefined;
  }
}
