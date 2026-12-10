import type { Shape } from '../domain/Shape.js';
import type { ShapeProvider } from '../extension-points/ShapeProvider.js';
import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';

export class ShapeRegistry {
  private readonly providers = new Map<string, ShapeProvider>();

  register(provider: ShapeProvider): void {
    if (!provider.name.trim()) throw new Error('invalid shape provider name');
    if (this.providers.has(provider.name)) {
      throw new DuplicateRegistrationError('shapes', provider.name);
    }
    this.providers.set(provider.name, provider);
  }

  unregister(name: string): boolean {
    return this.providers.delete(name);
  }

  has(name: string): boolean {
    return this.providers.has(name);
  }

  get(name: string): ShapeProvider | undefined {
    return this.providers.get(name);
  }

  require(name: string): ShapeProvider {
    const provider = this.providers.get(name);
    if (!provider) throw new Error(`unknown shape type: ${name} (is the plugin loaded?)`);
    return provider;
  }

  resolveForDecode(tag: string, dataKind?: string): ShapeProvider {
    if (dataKind) {
      for (const provider of this.providers.values()) {
        if (provider.dataKind === dataKind && provider.tag === tag) return provider;
      }
    }
    for (const provider of this.providers.values()) {
      if (!provider.dataKind && provider.tag === tag) return provider;
    }
    throw new Error(`unknown shape type: ${tag} (is the plugin loaded?)`);
  }

  createEmpty(type: string, id: string): Shape {
    return this.require(type).createEmpty(id);
  }

  create(type: string, id: string, params: readonly string[]): Shape {
    return this.require(type).create(id, params);
  }

  formatCreated(type: string, shape: Shape, parentId?: string): string {
    const provider = this.require(type);
    if (provider.formatCreated) return provider.formatCreated(shape, parentId);
    return `${shape.tag}#${shape.id} created${parentId === undefined ? '' : ` in g#${parentId}`}`;
  }

  list(): readonly ShapeProvider[] {
    return [...this.providers.values()];
  }
}
