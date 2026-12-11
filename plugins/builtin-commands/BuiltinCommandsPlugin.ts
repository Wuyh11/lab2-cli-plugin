import { InputNumber } from '../../src/kernel/application/InputNumber.js';
import type { PluginContext } from '../../src/kernel/extension-points/PluginContext.js';
import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { SimpleCommand } from './SimpleCommand.js';

export class BuiltinCommandsPlugin implements PluginModule {
  readonly name = '@svgframe/plugin-builtin-commands';
  readonly contributes = {
    commands: [
      'init', 'read', 'save', 'canvas', 'create', 'delete', 'move', 'scale', 'set',
      'group', 'ungroup', 'addto', 'front', 'back', 'tree', 'show', 'undo', 'redo', 'help',
    ],
  } as const;

  activate(context: PluginContext): void {
    context.registerCommand(new SimpleCommand('init', 'init [w] [h]', false, (args, ctx) => {
      args.count(0, 2);
      const width = args.optional(0) === undefined ? 800 : InputNumber.parse(args.at(0));
      const height = args.optional(1) === undefined ? 600 : InputNumber.parse(args.at(1));
      return ctx.editor.init(width, height);
    }));
    context.registerCommand(new SimpleCommand('read', 'read <file.svg>', false, (args, ctx) => {
      return ctx.editor.read(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('save', 'save [file.svg]', true, (args, ctx) => {
      return ctx.editor.save(args.count(0, 1).optional(0));
    }));
    context.registerCommand(new SimpleCommand('canvas', 'canvas [w h]', true, (args, ctx) => {
      args.count(0, 2);
      if (args.length === 1) throw new Error('usage: canvas [w h]');
      return args.length
        ? ctx.editor.canvas(InputNumber.parse(args.at(0)), InputNumber.parse(args.at(1)))
        : ctx.editor.canvas();
    }));
    context.registerCommand(new SimpleCommand('create', 'create <type> <id> [params…] [in <containerId>]', true, (args, ctx) => {
      args.count(2, Infinity);
      const tail = args.createTail();
      return ctx.editor.create(args.at(0), args.at(1), tail.params, tail.parent);
    }));
    context.registerCommand(new SimpleCommand('delete', 'delete <id>', true, (args, ctx) => {
      return ctx.editor.delete(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('move', 'move <id> <dx> <dy>', true, (args, ctx) => {
      args.count(3);
      return ctx.editor.move(args.at(0), InputNumber.parse(args.at(1)), InputNumber.parse(args.at(2)));
    }));
    context.registerCommand(new SimpleCommand('scale', 'scale <id> <factor>', true, (args, ctx) => {
      args.count(2);
      return ctx.editor.scale(args.at(0), InputNumber.parse(args.at(1)));
    }));
    context.registerCommand(new SimpleCommand('set', 'set <id> <attr> <value>', true, (args, ctx) => {
      args.count(3);
      return ctx.editor.set(args.at(0), args.at(1), args.at(2));
    }));
    context.registerCommand(new SimpleCommand('group', 'group <newGid> <id1> [id2…]', true, (args, ctx) => {
      args.count(2, Infinity);
      return ctx.editor.group(args.at(0), args.values(1));
    }));
    context.registerCommand(new SimpleCommand('ungroup', 'ungroup <gid>', true, (args, ctx) => {
      return ctx.editor.ungroup(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('addto', 'addto <gid> <id>', true, (args, ctx) => {
      args.count(2);
      return ctx.editor.addTo(args.at(0), args.at(1));
    }));
    context.registerCommand(new SimpleCommand('front', 'front <id>', true, (args, ctx) => {
      return ctx.editor.front(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('back', 'back <id>', true, (args, ctx) => {
      return ctx.editor.back(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('tree', 'tree [id]', true, (args, ctx) => {
      return ctx.editor.tree(args.count(0, 1).optional(0));
    }));
    context.registerCommand(new SimpleCommand('show', 'show <id>', true, (args, ctx) => {
      return ctx.editor.show(args.count(1).at(0));
    }));
    context.registerCommand(new SimpleCommand('undo', 'undo', true, (args, ctx) => {
      args.count(0);
      return ctx.editor.undo();
    }));
    context.registerCommand(new SimpleCommand('redo', 'redo', true, (args, ctx) => {
      args.count(0);
      return ctx.editor.redo();
    }));
    context.registerCommand(new SimpleCommand('help', 'help', false, (args, ctx) => {
      args.count(0);
      return ctx.commands.map(command => command.syntax).join('\n');
    }));
  }
}
