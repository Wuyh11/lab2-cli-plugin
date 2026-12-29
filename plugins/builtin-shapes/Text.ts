import { Shape } from '../../src/kernel/domain/Shape.js';

export class Text extends Shape {
  constructor(id: string) {
    super(id);
    this.initializeGeometry();
    this.initializeTextContent('');
  }

  get tag(): string { return 'text'; }
  protected get geometry(): readonly string[] { return ['x', 'y']; }
  protected get horizontal(): readonly string[] { return ['x']; }
  protected get vertical(): readonly string[] { return ['y']; }
  protected blank(): Text { return new Text(this.id); }

  override set(key: string, value: string): void {
    if (key === 'text') this.setTextContent(value);
    else super.set(key, value);
  }
}
