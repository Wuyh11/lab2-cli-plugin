import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { StatsCommand } from './StatsCommand.js';

export default {
  name: '@svgframe/plugin-command-stats',
  contributes: { commands: ['stats'] },
  activate(context) {
    context.registerCommand(new StatsCommand());
  },
} satisfies PluginModule;
