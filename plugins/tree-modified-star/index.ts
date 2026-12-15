import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { ModifiedStarDecorator } from './ModifiedStarDecorator.js';

export { ModifiedStarDecorator } from './ModifiedStarDecorator.js';

export default {
  name: '@svgframe/plugin-tree-modified-star',
  contributes: { decorators: ['modified-star'] },
  activate(context) { context.registerTreeDecorator(new ModifiedStarDecorator()); },
} satisfies PluginModule;
