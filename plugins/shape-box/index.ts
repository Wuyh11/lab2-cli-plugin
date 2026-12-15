import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { BoxAttributeHandler } from './BoxAttributeHandler.js';
import { BoxShapeProvider } from './BoxShapeProvider.js';

export { BoxShape } from './BoxShape.js';
export { BoxShapeProvider } from './BoxShapeProvider.js';

export default {
  name: '@svgframe/plugin-shape-box',
  contributes: { shapes: ['box'], attributes: ['box-fill', 'box-label'] },
  activate(context) {
    context.registerShape(new BoxShapeProvider());
    context.registerAttributeHandler(new BoxAttributeHandler('fill'));
    context.registerAttributeHandler(new BoxAttributeHandler('label'));
  },
} satisfies PluginModule;
