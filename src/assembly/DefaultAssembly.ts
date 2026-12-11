import builtinCommandsPlugin from '../../plugins/builtin-commands/index.js';
import builtinShapesPlugin from '../../plugins/builtin-shapes/index.js';
import { Editor } from '../kernel/application/Editor.js';
import { CommandDispatcher } from '../kernel/cli/CommandDispatcher.js';
import type { PluginModule } from '../kernel/extension-points/PluginModule.js';
import { FsDirectoryAdapter } from '../kernel/infrastructure/FsDirectoryAdapter.js';
import { LocalDocumentStore } from '../kernel/infrastructure/LocalDocumentStore.js';
import type { DirectoryReader } from '../kernel/ports/DirectoryReader.js';
import type { DocumentStore } from '../kernel/ports/DocumentStore.js';
import { KernelRegistries } from '../kernel/registries/KernelRegistries.js';

export interface AssemblyOptions {
  readonly store?: DocumentStore;
  readonly directoryReader?: DirectoryReader;
  readonly cwd?: () => string;
  readonly includeBuiltins?: boolean;
  readonly plugins?: readonly PluginModule[];
}

export class DefaultAssembly {
  readonly registries: KernelRegistries;
  readonly store: DocumentStore;
  readonly editor: Editor;
  readonly dispatcher: CommandDispatcher;

  constructor(options: AssemblyOptions = {}) {
    this.registries = new KernelRegistries();
    const context = this.registries.createPluginContext();
    if (options.includeBuiltins ?? true) {
      builtinShapesPlugin.activate(context);
      builtinCommandsPlugin.activate(context);
    }
    for (const plugin of options.plugins ?? []) {
      plugin.activate(context);
    }
    this.store = options.store ?? new LocalDocumentStore(this.registries.shapes);
    this.editor = new Editor(this.store, this.registries);
    this.dispatcher = new CommandDispatcher(this.editor, this.registries.commands, {
      directoryReader: options.directoryReader ?? new FsDirectoryAdapter(),
      cwd: options.cwd,
    });
  }
}
