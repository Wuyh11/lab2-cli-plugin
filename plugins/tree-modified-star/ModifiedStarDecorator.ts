import type { Shape } from '../../src/kernel/domain/Shape.js';
import type { SvgDocument } from '../../src/kernel/domain/SvgDocument.js';
import type { DocumentEvent, TreeDecorator } from '../../src/kernel/extension-points/TreeDecorator.js';

export class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  private hasBaseline = false;
  private savedRevisionId?: number;
  private savedOwn = new Map<string, string>();
  private savedRootOwn = '';
  private readonly selfDirtyIds = new Set<string>();
  private readonly dirtyIds = new Set<string>();
  private rootDirty = false;

  onDocumentEvent(event: DocumentEvent): void {
    if (event.type === 'init' || event.type === 'read' || event.type === 'save') {
      this.captureBaseline(event.document, event.revisionId);
      return;
    }
    if (!this.hasBaseline) return;
    if (
      event.revisionId !== undefined
      && this.savedRevisionId !== undefined
      && event.revisionId === this.savedRevisionId
    ) {
      this.selfDirtyIds.clear();
      this.dirtyIds.clear();
      this.rootDirty = false;
      return;
    }
    if (event.affectedIds) {
      this.recomputeIncremental(event.document, event.affectedIds);
    } else {
      this.recomputeFull(event.document);
    }
  }

  decorateRoot(_document: SvgDocument): string | undefined {
    return !this.hasBaseline || this.rootDirty ? '*' : undefined;
  }

  decorateShape(shape: Shape): string | undefined {
    return !this.hasBaseline || this.dirtyIds.has(shape.id) ? '*' : undefined;
  }

  private captureBaseline(document: SvgDocument, revisionId?: number): void {
    this.hasBaseline = true;
    this.savedRevisionId = revisionId;
    this.savedOwn = new Map(document.flatten().map(shape => [shape.id, this.shallowSignature(shape)]));
    this.savedRootOwn = this.rootShallowSignature(document);
    this.selfDirtyIds.clear();
    this.dirtyIds.clear();
    this.rootDirty = false;
  }

  private recomputeIncremental(document: SvgDocument, affectedIds: ReadonlySet<string>): void {
    const candidates = new Map<string, Shape>();
    for (const id of affectedIds) {
      if (!id) continue;
      const shape = document.tryFind(id);
      if (!shape) {
        this.selfDirtyIds.delete(id);
        this.dirtyIds.delete(id);
        continue;
      }
      let cursor: Shape | undefined = shape;
      while (cursor && cursor.id) {
        if (candidates.has(cursor.id)) break;
        candidates.set(cursor.id, cursor);
        const parent = document.parentOf(cursor);
        cursor = parent.id ? parent : undefined;
      }
    }

    const ordered = [...candidates.values()].sort(
      (left, right) => this.depthOf(document, right) - this.depthOf(document, left),
    );
    for (const shape of ordered) {
      this.recomputeShape(shape);
    }
    this.recomputeRoot(document);
  }

  private recomputeFull(document: SvgDocument): void {
    this.selfDirtyIds.clear();
    this.dirtyIds.clear();
    for (const child of document.children) {
      this.recomputeSubtreePostOrder(child);
    }
    this.recomputeRoot(document);
  }

  private recomputeSubtreePostOrder(shape: Shape): void {
    for (const child of shape.children) {
      this.recomputeSubtreePostOrder(child);
    }
    this.recomputeShape(shape);
  }

  private recomputeShape(shape: Shape): void {
    const isSelfDirty = this.shallowSignature(shape) !== this.savedOwn.get(shape.id);
    if (isSelfDirty) this.selfDirtyIds.add(shape.id);
    else this.selfDirtyIds.delete(shape.id);

    const isDirty = isSelfDirty || shape.children.some(child => this.dirtyIds.has(child.id));
    if (isDirty) this.dirtyIds.add(shape.id);
    else this.dirtyIds.delete(shape.id);
  }

  private recomputeRoot(document: SvgDocument): void {
    const rootSelfDirty = this.rootShallowSignature(document) !== this.savedRootOwn;
    this.rootDirty = rootSelfDirty || document.children.some(child => this.dirtyIds.has(child.id));
  }

  private depthOf(document: SvgDocument, shape: Shape): number {
    let depth = 0;
    let cursor: Shape = shape;
    while (cursor.id) {
      const parent = document.parentOf(cursor);
      depth++;
      if (!parent.id) break;
      cursor = parent;
    }
    return depth;
  }

  private rootShallowSignature(document: SvgDocument): string {
    return JSON.stringify([document.width, document.height, document.children.map(child => child.id)]);
  }

  private shallowSignature(shape: Shape): string {
    return JSON.stringify([
      shape.kind,
      shape.tag,
      shape.id,
      [...shape.getAttributes()],
      shape.textContent,
      shape.children.map(child => child.id),
    ]);
  }
}
