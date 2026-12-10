import { Group } from '../../src/kernel/domain/Group.js';
import type { PluginContext } from '../../src/kernel/extension-points/PluginContext.js';
import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';
import { Circle } from './Circle.js';
import { Ellipse } from './Ellipse.js';
import { Line } from './Line.js';
import { Rect } from './Rect.js';
import { StandardShapeProvider } from './StandardShapeProvider.js';
import { Text } from './Text.js';

export class BuiltinShapesPlugin implements PluginModule {
  readonly name = '@svgframe/plugin-builtin-shapes';
  readonly contributes = { shapes: ['rect', 'circle', 'ellipse', 'line', 'text', 'g'] } as const;

  activate(context: PluginContext): void {
    context.registerShape(new StandardShapeProvider('rect', id => new Rect(id), ['x', 'y', 'width', 'height'], 'fill'));
    context.registerShape(new StandardShapeProvider('circle', id => new Circle(id), ['cx', 'cy', 'r'], 'fill'));
    context.registerShape(new StandardShapeProvider('ellipse', id => new Ellipse(id), ['cx', 'cy', 'rx', 'ry'], 'fill'));
    context.registerShape(new StandardShapeProvider('line', id => new Line(id), ['x1', 'y1', 'x2', 'y2'], 'stroke'));
    context.registerShape(new StandardShapeProvider('text', id => new Text(id), ['x', 'y', 'text']));
    context.registerShape(new StandardShapeProvider('g', id => new Group(id), []));
  }
}
