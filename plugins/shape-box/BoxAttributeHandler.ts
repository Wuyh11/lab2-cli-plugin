import type { AttributeHandler, AttributeHandlerContext } from '../../src/kernel/extension-points/AttributeHandler.js';
import { BoxShape } from './BoxShape.js';

export class BoxAttributeHandler implements AttributeHandler {
  constructor(private readonly attribute: 'fill' | 'label') {}

  get name(): string { return `box-${this.attribute}`; }

  handles(id: string, attr: string, { shape }: AttributeHandlerContext): boolean {
    return attr === this.attribute && shape.id === id && shape instanceof BoxShape;
  }

  apply(id: string, attr: string, value: string, { shape }: AttributeHandlerContext): string {
    if (!(shape instanceof BoxShape) || shape.id !== id || attr !== this.attribute) {
      throw new Error(`invalid target for ${this.name}: ${id}.${attr}`);
    }
    if (this.attribute === 'fill') {
      shape.setFill(value);
      return `box#${id} fill propagated to ${id}-rect`;
    }
    shape.setLabel(value);
    return `box#${id} label updated: ${JSON.stringify(value)}`;
  }
}
