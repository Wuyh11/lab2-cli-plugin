import type { ReadOnlyDocumentView } from '../domain/ReadOnlyDocumentView.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { DirectoryReader } from '../ports/DirectoryReader.js';

export interface CommandArguments {
  readonly length: number;
  count(minimum: number, maximum?: number): this;
  at(index: number): string;
  optional(index: number): string | undefined;
  values(start?: number): readonly string[];
  createTail(): { params: readonly string[]; parent?: string };
}

export interface CommandEditorFacade {
  getDocument(): SvgDocument;
  getReadOnlyDocument(): ReadOnlyDocumentView;
  init(width?: number, height?: number): string;
  read(path: string): Promise<string>;
  save(path?: string): Promise<string>;
  canvas(width?: number, height?: number): string;
  create(type: string, id: string, params: readonly string[], parent?: string): string;
  delete(id: string): string;
  move(id: string, dx: number, dy: number): string;
  scale(id: string, factor: number): string;
  set(id: string, attribute: string, value: string): string;
  group(id: string, members: readonly string[]): string;
  ungroup(id: string): string;
  addTo(groupId: string, id: string): string;
  front(id: string): string;
  back(id: string): string;
  tree(id?: string): string;
  show(id: string): string;
  undo(): string;
  redo(): string;
}

export interface CommandExecutionContext {
  readonly editor: CommandEditorFacade;
  readonly commands: readonly Command[];
  readonly directoryReader?: DirectoryReader;
  readonly cwd: () => string;
}

export interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  execute(args: CommandArguments, context: CommandExecutionContext): string | Promise<string>;
}
