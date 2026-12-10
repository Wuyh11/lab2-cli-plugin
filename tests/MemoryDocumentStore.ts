import type { SvgDocument } from '../src/kernel/domain/SvgDocument.js';
import { SvgCodec } from '../src/kernel/infrastructure/SvgCodec.js';
import type { DocumentStore } from '../src/kernel/ports/DocumentStore.js';
import type { ShapeRegistry } from '../src/kernel/registries/ShapeRegistry.js';

export class MemoryDocumentStore implements DocumentStore {
  private readonly files = new Map<string, string>();
  private readonly codec: SvgCodec;

  constructor(shapes: ShapeRegistry) {
    this.codec = new SvgCodec(shapes);
  }

  put(path: string, source: string): void { this.files.set(path, source); }
  get(path: string): string | undefined { return this.files.get(path); }

  async read(path: string) {
    const source = this.files.get(path);
    if (source === undefined) throw new Error(`cannot read file: ${path}`);
    return this.codec.decode(source);
  }

  async write(path: string, document: SvgDocument): Promise<void> {
    if (path === 'readonly.svg') throw new Error(`cannot write file: ${path}`);
    this.files.set(path, this.codec.encode(document));
  }
}
