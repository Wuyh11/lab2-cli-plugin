import type { RecorderRef } from './ChangeRecorder.js';

export abstract class Shape {
  private readonly attributes = new Map<string, string>();
  private textBody?: string;
  private recorderRef?: RecorderRef;

  protected constructor(private readonly identifier: string, internal = false) {
    if (!internal && (!identifier || /[\s#<>"'&=\x00-\x1f]/u.test(identifier))) {
      throw new Error(`invalid id: ${identifier}`);
    }
  }

  get id(): string { return this.identifier; }
  abstract get tag(): string;
  /** Semantic shape kind (defaults to XML tag; composite shapes may override e.g. 'box'). */
  get kind(): string { return this.tag; }
  protected abstract get geometry(): readonly string[];
  protected abstract get horizontal(): readonly string[];
  protected abstract get vertical(): readonly string[];
  protected abstract blank(): Shape;
  get children(): readonly Shape[] { return []; }
  get isContainer(): boolean { return false; }

  /** Attach or detach the document recorder indirection for O(1) transaction journaling. */
  bindRecorderRef(recorderRef?: RecorderRef): void {
    this.recorderRef = recorderRef;
  }

  protected initializeGeometry(): void {
    for (const key of this.geometry) this.attributes.set(key, '0');
  }

  protected initializeTextContent(initial = ''): void {
    this.textBody = initial;
  }

  protected setTextContent(value: string): void {
    this.validateText(value);
    const prev = this.textBody ?? '';
    this.textBody = value;
    this.recorderRef?.current?.record({
      kind: 'setText',
      affectedIds: [this.identifier],
      apply: () => { this.textBody = value; },
      invert: () => { this.textBody = prev; },
    });
  }

  getAttribute(key: string): string | undefined { return this.attributes.get(key); }
  getAttributes(): ReadonlyMap<string, string> { return new Map(this.attributes); }
  /** Attributes emitted when serializing to SVG XML (composite shapes may include marker attrs such as data-kind). */
  getSerializationAttributes(): ReadonlyMap<string, string> { return this.getAttributes(); }

  set(key: string, value: string): void {
    if (this.geometry.includes(key) || key === 'stroke-width') {
      const number = Shape.number(value);
      if (['width', 'height', 'r', 'rx', 'ry', 'stroke-width'].includes(key) && number < 0) {
        throw new Error(`${key} must be non-negative`);
      }
      this.assignAttribute(key, String(number));
    } else if (['fill', 'stroke'].includes(key)) {
      this.validateText(value);
      this.assignAttribute(key, value);
    } else {
      throw new Error(`unknown attribute: ${key}`);
    }
  }

  /** Imported presentation attributes are retained without widening the CLI set whitelist. */
  importAttribute(key: string, value: string): void {
    if (['font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline',
      'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
      'stroke-dasharray', 'visibility', 'display', 'data-kind'].includes(key)) {
      this.validateText(value);
      this.assignAttribute(key, value);
    } else this.set(key, value);
  }

  move(dx: number, dy: number): void {
    if (![dx, dy].every(Number.isFinite)) throw new Error('move offsets must be finite');
    for (const key of this.horizontal) this.set(key, String(Number(this.attributes.get(key)) + dx));
    for (const key of this.vertical) this.set(key, String(Number(this.attributes.get(key)) + dy));
  }

  scale(factor: number): void {
    if (!Number.isFinite(factor) || factor <= 0) throw new Error('scale factor must be positive');
    for (const key of this.geometry) this.set(key, String(Number(this.attributes.get(key)) * factor));
  }

  clone(): Shape {
    const copy = this.blank();
    for (const [key, value] of this.attributes) copy.attributes.set(key, value);
    if (this.textBody !== undefined) copy.textBody = this.textBody;
    return copy;
  }

  get textContent(): string | undefined { return this.textBody; }

  protected validateText(value: string): void {
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/u.test(value)) {
      throw new Error('invalid XML character');
    }
  }

  private assignAttribute(key: string, next: string): void {
    const hadKey = this.attributes.has(key);
    const prev = this.attributes.get(key);
    this.attributes.set(key, next);
    this.recorderRef?.current?.record({
      kind: 'setAttr',
      affectedIds: [this.identifier],
      apply: () => { this.attributes.set(key, next); },
      invert: () => {
        if (hadKey && prev !== undefined) this.attributes.set(key, prev);
        else this.attributes.delete(key);
      },
    });
  }

  static number(value: string): number {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value))) {
      throw new Error(`invalid number: ${value}`);
    }
    return Number(value);
  }
}
