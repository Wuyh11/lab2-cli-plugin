import type { AttributeHandler } from '../kernel/extension-points/AttributeHandler.js';
import type { Command } from '../kernel/extension-points/Command.js';
import type { PluginContributes, PluginModule } from '../kernel/extension-points/PluginModule.js';
import type { ShapeProvider } from '../kernel/extension-points/ShapeProvider.js';
import type { TreeDecorator } from '../kernel/extension-points/TreeDecorator.js';
import { DuplicateRegistrationError } from '../kernel/registries/DuplicateRegistrationError.js';
import { KernelRegistries } from '../kernel/registries/KernelRegistries.js';

type Category = 'shapes' | 'commands' | 'decorators' | 'attributes';
type Entry = { readonly category: Category; readonly name: string; readonly value: ShapeProvider | Command | TreeDecorator | AttributeHandler };
const categories: readonly Category[] = ['shapes', 'commands', 'decorators', 'attributes'];

function names(entries: readonly Entry[]): Record<Category, string[]> {
  return {
    shapes: entries.filter(item => item.category === 'shapes').map(item => item.name).sort(),
    commands: entries.filter(item => item.category === 'commands').map(item => item.name).sort(),
    decorators: entries.filter(item => item.category === 'decorators').map(item => item.name).sort(),
    attributes: entries.filter(item => item.category === 'attributes').map(item => item.name).sort(),
  };
}

function declaredNames(contributes: PluginContributes): Record<Category, string[]> {
  return {
    shapes: [...(contributes.shapes ?? [])].sort(),
    commands: [...(contributes.commands ?? [])].sort(),
    decorators: [...(contributes.decorators ?? [])].sort(),
    attributes: [...(contributes.attributes ?? [])].sort(),
  };
}

export class PluginPipeline {
  constructor(readonly registries: KernelRegistries) {}

  loadSync(plugin: PluginModule, manifest: PluginContributes & { readonly name: string }, options?: Readonly<Record<string, unknown>>): string | undefined {
    const staged: Entry[] = [];
    try {
      const result = plugin.activate(this.context(staged), options);
      if (result instanceof Promise) throw new Error('asynchronous activation requires dynamic loading');
      return this.commit(plugin, manifest, staged);
    } catch (error) {
      return this.failure(plugin.name, error);
    }
  }

  async load(plugin: PluginModule, manifest: PluginContributes & { readonly name: string }, options?: Readonly<Record<string, unknown>>): Promise<string | undefined> {
    const staged: Entry[] = [];
    try {
      await plugin.activate(this.context(staged), options);
      return this.commit(plugin, manifest, staged);
    } catch (error) {
      return this.failure(plugin.name, error);
    }
  }

  private context(staged: Entry[]) {
    const add = (category: Category, name: string, value: Entry['value']): void => {
      if (staged.some(item => item.category === category && item.name === name)) {
        throw new DuplicateRegistrationError(category, name);
      }
      staged.push({ category, name, value });
    };
    return {
      registerShape: (value: ShapeProvider) => add('shapes', value.name, value),
      registerCommand: (value: Command) => add('commands', value.name, value),
      registerTreeDecorator: (value: TreeDecorator) => add('decorators', value.name, value),
      registerAttributeHandler: (value: AttributeHandler) => add('attributes', value.name, value),
    };
  }

  private commit(plugin: PluginModule, manifest: PluginContributes & { readonly name: string }, staged: readonly Entry[]): string | undefined {
    const declared = declaredNames(manifest);
    const registered = names(staged);
    if (plugin.name !== manifest.name || categories.some(category => JSON.stringify(declared[category]) !== JSON.stringify(registered[category]))) {
      return `error: plugin manifest mismatch: ${plugin.name} (declared: ${JSON.stringify(declared)}, registered: ${JSON.stringify(registered)})`;
    }
    for (const item of staged) {
      if (this.has(item)) return `error: duplicate registration: ${item.category}/${item.name}`;
    }
    const committed: Entry[] = [];
    try {
      for (const item of staged) {
        this.register(item);
        committed.push(item);
      }
    } catch (error) {
      for (const item of committed.reverse()) this.unregister(item);
      return this.failure(plugin.name, error);
    }
    return undefined;
  }

  private has(item: Entry): boolean {
    if (item.category === 'shapes') return this.registries.shapes.has(item.name);
    if (item.category === 'commands') return this.registries.commands.has(item.name);
    if (item.category === 'decorators') return this.registries.treeDecorators.has(item.name);
    return this.registries.attributeHandlers.has(item.name);
  }

  private register(item: Entry): void {
    if (item.category === 'shapes') this.registries.shapes.register(item.value as ShapeProvider);
    else if (item.category === 'commands') this.registries.commands.register(item.value as Command);
    else if (item.category === 'decorators') this.registries.treeDecorators.register(item.value as TreeDecorator);
    else this.registries.attributeHandlers.register(item.value as AttributeHandler);
  }

  private unregister(item: Entry): void {
    if (item.category === 'shapes') this.registries.shapes.unregister(item.name);
    else if (item.category === 'commands') this.registries.commands.unregister(item.name);
    else if (item.category === 'decorators') this.registries.treeDecorators.unregister(item.name);
    else this.registries.attributeHandlers.unregister(item.name);
  }

  private failure(name: string, error: unknown): string {
    if (error instanceof DuplicateRegistrationError) return `error: ${error.message}`;
    const reason = error instanceof Error ? error.message : String(error);
    return `error: plugin failed to activate: ${name} (${reason})`;
  }
}
