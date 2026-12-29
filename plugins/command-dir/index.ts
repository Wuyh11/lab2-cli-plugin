import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { DirCommand } from './DirCommand.js';

export default {
  name: '@svgframe/plugin-command-dir',
  contributes: { commands: ['dir'] },
  activate(context) {
    context.registerCommand(new DirCommand());
  },
} satisfies PluginModule;
