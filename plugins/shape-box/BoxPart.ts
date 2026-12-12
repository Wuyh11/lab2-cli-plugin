import { Shape } from '../../src/kernel/domain/Shape.js';

/** New boxes can be built without a registry or a dependency on builtin-shapes. */
export class BoxPart extends Shape {
  private content?: string;

  constructor(id: string, private readonly element: 'rect' | 'text') {
    super(id);
    this.initializeGeometry();
    if (element === 'text') this.content = '';
  }

  get tag(): string { return this.element; }
  protected get geometry(): readonly string[] {
    return this.element === 'rect' ? ['x', 'y', 'width', 'height'] : ['x', 'y'];
  }
  protected get horizontal(): readonly string[] { return ['x']; }
  protected get vertical(): readonly string[] { return ['y']; }
  override get textContent(): string | undefined { return this.content; }

  override set(key: string, value: string): void {
    if (this.element === 'text' && key === 'text') {
      this.validateText(value);
      this.content = value;
    } else {
      super.set(key, value);
    }
  }

  protected blank(): BoxPart {
    const copy = new BoxPart(this.id, this.element);
    copy.content = this.content;
    return copy;
  }
}
