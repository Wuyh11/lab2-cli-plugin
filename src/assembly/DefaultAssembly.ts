import { existsSync, readFileSync } from 'node:fs';
import builtinCommandsPlugin from '../../plugins/builtin-commands/index.js';
import builtinShapesPlugin from '../../plugins/builtin-shapes/index.js';
import { Editor } from '../kernel/application/Editor.js';
import { CommandDispatcher } from '../kernel/cli/CommandDispatcher.js';
import type { PluginModule } from '../kernel/extension-points/PluginModule.js';
import type { PluginContributes } from '../kernel/extension-points/PluginModule.js';
import { FsDirectoryAdapter } from '../kernel/infrastructure/FsDirectoryAdapter.js';
import { LocalDocumentStore } from '../kernel/infrastructure/LocalDocumentStore.js';
import type { DirectoryReader } from '../kernel/ports/DirectoryReader.js';
import type { DocumentStore } from '../kernel/ports/DocumentStore.js';
import { KernelRegistries } from '../kernel/registries/KernelRegistries.js';
import { PluginPipeline } from './PluginPipeline.js';

function builtinManifest(pluginDir: string): { name: string; contributes?: PluginContributes } {
  const candidates = [
    new URL(`../../plugins/${pluginDir}/package.json`, import.meta.url),
    new URL(`../../../plugins/${pluginDir}/package.json`, import.meta.url),
  ];
  const manifestUrl = candidates.find(candidate => existsSync(candidate));
  if (!manifestUrl) throw new Error(`builtin plugin manifest not found: ${pluginDir}`);
  return JSON.parse(readFileSync(manifestUrl, 'utf8')) as { name: string; contributes?: PluginContributes };
}

export interface AssemblyOptions {
  readonly store?: DocumentStore;
  readonly directoryReader?: DirectoryReader;
  readonly cwd?: () => string;
  readonly includeBuiltins?: boolean;
  readonly plugins?: readonly PluginModule[];
}

export class DefaultAssembly {
  readonly registries: KernelRegistries;
  readonly pipeline: PluginPipeline;
  readonly errors: string[] = [];
  readonly store: DocumentStore;
  readonly editor: Editor;
  readonly dispatcher: CommandDispatcher;

  constructor(options: AssemblyOptions = {}, registries = new KernelRegistries()) {
    this.registries = registries;
    this.pipeline = new PluginPipeline(this.registries);
    if (options.includeBuiltins ?? true) {
      const shapes = builtinManifest('builtin-shapes');
      const commands = builtinManifest('builtin-commands');
      const shapeError = this.pipeline.loadSync(builtinShapesPlugin, { name: shapes.name, ...shapes.contributes });
      const commandError = this.pipeline.loadSync(builtinCommandsPlugin, { name: commands.name, ...commands.contributes });
      if (shapeError) this.errors.push(shapeError);
      if (commandError) this.errors.push(commandError);
    }
    for (const plugin of options.plugins ?? []) {
      const error = this.pipeline.loadSync(plugin, { name: plugin.name, ...plugin.contributes });
      if (error) this.errors.push(error);
    }
    this.store = options.store ?? new LocalDocumentStore(this.registries.shapes);
    this.editor = new Editor(this.store, this.registries);
    this.dispatcher = new CommandDispatcher(this.editor, this.registries.commands, {
      directoryReader: options.directoryReader ?? new FsDirectoryAdapter(),
      cwd: options.cwd,
    });
  }
}
