import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { BoxTypeLabelDecorator } from './BoxTypeLabelDecorator.js';

export { BoxTypeLabelDecorator } from './BoxTypeLabelDecorator.js';

export default {
  name: '@svgframe/plugin-tree-box-label',
  contributes: { decorators: ['box-type-label'] },
  activate(context) { context.registerTreeDecorator(new BoxTypeLabelDecorator()); },
} satisfies PluginModule;
