import { Group } from '../../src/kernel/domain/Group.js';
import type { Shape } from '../../src/kernel/domain/Shape.js';

export class BoxShape extends Group {
  private constructor(id: string) { super(id); }

  static fromChildren(id: string, children: readonly Shape[]): BoxShape {
    const box = new BoxShape(id);
    for (const child of children) box.insert(child);
    box.requirePart('rect');
    box.requirePart('label');
    return box;
  }

  override get kind(): string { return 'box'; }
  override canUngroup(): boolean { return false; }

  // Group.clone inserts the cloned children itself, including nested boxes.
  protected override blank(): BoxShape { return new BoxShape(this.id); }

  override getSerializationAttributes(): ReadonlyMap<string, string> {
    const attributes = new Map(this.getAttributes());
    attributes.set('data-kind', this.kind);
    return attributes;
  }

  protected override validateChildRemoval(child: Shape): void {
    if (child.id === `${this.id}-rect` || child.id === `${this.id}-label`) {
      throw new Error(`cannot remove required child: ${child.id}`);
    }
  }

  // Reordering is allowed. Resolve by direct child id, never by position or class.
  private requirePart(role: 'rect' | 'label'): Shape {
    const id = `${this.id}-${role}`;
    const tag = role === 'rect' ? 'rect' : 'text';
    const child = this.children.find(item => item.id === id);
    if (!child || child.tag !== tag || child.isContainer || (tag === 'text' && child.textContent === undefined)) {
      throw new Error(`invalid box ${this.id}: expected ${tag}#${id} as a direct child`);
    }
    return child;
  }

  setFill(value: string): void { this.requirePart('rect').set('fill', value); }
  setLabel(value: string): void { this.requirePart('label').set('text', value); }
}
