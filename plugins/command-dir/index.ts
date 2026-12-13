import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import type { DirectoryEntry } from '../../src/kernel/ports/DirectoryReader.js';

export default {
  name: '@svgframe/plugin-command-dir',
  contributes: { commands: ['dir'] },
  activate(context) {
    context.registerCommand({
      name: 'dir', syntax: 'dir', requiresDocument: false,
      async execute(args, { directoryReader, cwd }) {
        args.count(0);
        const path = cwd();
        const failure = `cannot read directory: ${path}`;
        if (!directoryReader) throw new Error(failure);
        let entries: readonly DirectoryEntry[];
        try {
          entries = await directoryReader.readEntries(path);
        } catch {
          throw new Error(failure);
        }
        const directories: string[] = [];
        const files: string[] = [];
        for (const { name, kind } of entries) {
          if (name === '.' || name === '..') continue;
          (kind === 'directory' ? directories : files).push(name);
        }
        return [
          ...directories.sort().map(name => `[DIR]  ${name}`),
          ...files.sort().map(name => `[FILE] ${name}`),
        ].join('\n') || '(empty directory)';
      },
    });
  },
} satisfies PluginModule;
