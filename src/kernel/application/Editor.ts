import type { ReadOnlyDocumentView } from '../domain/ReadOnlyDocumentView.js';
import { SvgDocument } from '../domain/SvgDocument.js';
import type { CommandEditorFacade } from '../extension-points/Command.js';
import type { DocumentEventType } from '../extension-points/TreeDecorator.js';
import type { DocumentStore } from '../ports/DocumentStore.js';
import { KernelRegistries } from '../registries/KernelRegistries.js';
import { CommandHistory, type HistoryExecuteOptions, type HistoryStats } from './CommandHistory.js';
import { DocumentFormatter } from './DocumentFormatter.js';
import { AddToOperation } from './operations/AddToOperation.js';
import { BackOperation } from './operations/BackOperation.js';
import { CreateOperation } from './operations/CreateOperation.js';
import { DeleteOperation } from './operations/DeleteOperation.js';
import { EditOperation } from './operations/EditOperation.js';
import { FrontOperation } from './operations/FrontOperation.js';
import { GroupOperation } from './operations/GroupOperation.js';
import { MoveOperation } from './operations/MoveOperation.js';
import { ScaleOperation } from './operations/ScaleOperation.js';
import { SetOperation } from './operations/SetOperation.js';
import { UngroupOperation } from './operations/UngroupOperation.js';

export class Editor implements CommandEditorFacade {
  private document?: SvgDocument;
  private path?: string;
  private readonly history: CommandHistory;
  private readonly formatter: DocumentFormatter;

  constructor(
    private readonly store: DocumentStore,
    private readonly registries: KernelRegistries = new KernelRegistries(),
    maxHistoryEntries = 500,
  ) {
    this.history = new CommandHistory(maxHistoryEntries);
    this.formatter = new DocumentFormatter(this.registries.treeDecorators);
  }

  requireDocument(): void { this.currentDocument(); }
  getDocument(): SvgDocument { return this.currentDocument(); }
  getReadOnlyDocument(): ReadOnlyDocumentView { return this.currentDocument(); }
  get historyStats(): HistoryStats { return this.history.stats; }

  private currentDocument(): SvgDocument {
    if (!this.document) throw new Error("no document. use 'init' or 'read' first");
    return this.document;
  }

  init(width = 800, height = 600): string {
    const document = new SvgDocument(width, height);
    this.document = document;
    this.path = undefined;
    const revisionId = this.history.barrier();
    this.notify('init', document, revisionId, new Set(['']));
    return `canvas ${width}x${height} created`;
  }

  async read(path: string): Promise<string> {
    const loaded = await this.store.read(path);
    this.document = loaded.document;
    this.path = path;
    const revisionId = this.history.barrier();
    this.notify('read', loaded.document, revisionId, new Set(['']));
    return [...loaded.warnings, `read ${path} (${loaded.document.size} elements)`].join('\n');
  }

  async save(path?: string): Promise<string> {
    const document = this.currentDocument();
    const target = path ?? this.path;
    if (!target) throw new Error('no file path. use save <file.svg>');
    await this.store.write(target, document);
    this.path = target;
    const revisionId = this.history.barrier();
    this.notify('save', document, revisionId, new Set());
    return `saved to ${target} (${document.size} elements)`;
  }

  canvas(width?: number, height?: number): string {
    const document = this.currentDocument();
    if (width === undefined && height === undefined) return `canvas ${document.width}x${document.height}`;
    if (width === undefined || height === undefined) throw new Error('usage: canvas [w h]');
    document.resize(width, height);
    const revisionId = this.history.barrier();
    this.notify('canvas', document, revisionId, new Set(['']));
    return `canvas resized to ${width}x${height}`;
  }

  create(type: string, id: string, params: readonly string[], parent?: string): string {
    return this.execute(new CreateOperation(this.registries.shapes, type, id, params, parent));
  }

  delete(id: string): string { return this.execute(new DeleteOperation(id)); }
  move(id: string, dx: number, dy: number): string { return this.execute(new MoveOperation(id, dx, dy)); }
  scale(id: string, factor: number): string { return this.execute(new ScaleOperation(id, factor)); }

  set(id: string, attribute: string, value: string): string {
    return this.execute(new SetOperation(this.registries.attributeHandlers, id, attribute, value));
  }

  group(id: string, members: readonly string[]): string { return this.execute(new GroupOperation(id, members)); }
  ungroup(id: string): string { return this.execute(new UngroupOperation(id)); }
  addTo(groupId: string, id: string): string { return this.execute(new AddToOperation(groupId, id)); }
  front(id: string): string { return this.execute(new FrontOperation(id)); }
  back(id: string): string { return this.execute(new BackOperation(id)); }

  execute(operation: EditOperation, options?: HistoryExecuteOptions): string {
    const result = this.history.execute(operation, this.currentDocument(), options);
    this.document = result.document;
    this.notify('edit', result.document, result.revisionId, result.affectedIds);
    return result.message;
  }

  undo(): string {
    const result = this.history.undo(this.currentDocument());
    this.document = result.document;
    this.notify('undo', result.document, result.revisionId, result.affectedIds);
    return result.message;
  }

  redo(): string {
    const result = this.history.redo(this.currentDocument());
    this.document = result.document;
    this.notify('redo', result.document, result.revisionId, result.affectedIds);
    return result.message;
  }

  tree(id?: string): string { return this.formatter.tree(this.currentDocument(), id); }
  show(id: string): string { return this.formatter.show(this.currentDocument(), id); }

  private notify(
    type: DocumentEventType,
    document: SvgDocument,
    revisionId: number,
    affectedIds: ReadonlySet<string>,
  ): void {
    this.registries.treeDecorators.notify({
      type,
      document,
      revisionId,
      affectedIds,
    });
  }
}
