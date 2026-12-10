import type { Shape } from '../../src/kernel/domain/Shape.js';
import type { ShapeProvider } from '../../src/kernel/extension-points/ShapeProvider.js';

export class StandardShapeProvider implements ShapeProvider {
  readonly tag: string;

  constructor(
    readonly name: string,
    private readonly build: (id: string) => Shape,
    private readonly required: readonly string[],
    private readonly optional?: string,
  ) {
    this.tag = name;
  }

  createEmpty(id: string): Shape {
    return this.build(id);
  }

  create(id: string, params: readonly string[]): Shape {
    const minimum = this.required.length;
    if (params.length < minimum || params.length > minimum + Number(Boolean(this.optional))) {
      const requiredUsage = this.required.map(key => `<${key}>`).join(' ');
      const optionalUsage = this.optional ? ` [${this.optional}]` : '';
      const middle = requiredUsage ? ` ${requiredUsage}` : '';
      throw new Error(`usage: create ${this.name} <id>${middle}${optionalUsage} [in <containerId>]`);
    }
    const shape = this.build(id);
    this.required.forEach((key, index) => shape.set(key, params[index]!));
    if (this.optional && params[minimum] !== undefined) shape.set(this.optional, params[minimum]!);
    return shape;
  }
}
