import type { AttributeConflictPolicy } from '../extension-points/AttributeHandler.js';
import type { PluginContext } from '../extension-points/PluginContext.js';
import { AttributeHandlerRegistry } from './AttributeHandlerRegistry.js';
import { CommandRegistry } from './CommandRegistry.js';
import { ShapeRegistry } from './ShapeRegistry.js';
import { TreeDecoratorRegistry } from './TreeDecoratorRegistry.js';

export class KernelRegistries {
  readonly shapes: ShapeRegistry;
  readonly commands: CommandRegistry;
  readonly treeDecorators: TreeDecoratorRegistry;
  readonly attributeHandlers: AttributeHandlerRegistry;

  constructor(
    attributeConflictPolicy: AttributeConflictPolicy = 'priority',
    maxDecoratorFailures = 3,
  ) {
    this.shapes = new ShapeRegistry();
    this.commands = new CommandRegistry();
    this.treeDecorators = new TreeDecoratorRegistry(maxDecoratorFailures);
    this.attributeHandlers = new AttributeHandlerRegistry(attributeConflictPolicy);
  }

  createPluginContext(): PluginContext {
    return {
      registerShape: provider => this.shapes.register(provider),
      registerCommand: command => this.commands.register(command),
      registerTreeDecorator: decorator => this.treeDecorators.register(decorator),
      registerAttributeHandler: handler => this.attributeHandlers.register(handler),
    };
  }
}
