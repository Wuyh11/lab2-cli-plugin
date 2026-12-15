import type { PluginModule } from '../../src/kernel/extension-points/PluginModule.js';

export default {
  name: '@svgframe/plugin-command-stats',
  contributes: { commands: ['stats'] },
  activate(context) {
    context.registerCommand({
      name: 'stats', syntax: 'stats', requiresDocument: true,
      execute(args, { editor }) {
        args.count(0);
        const counts = new Map<string, number>();
        let total = 0;
        let containers = 0;
        // flatten visits descendants in pre-order, excluding the synthetic SVG root.
        for (const shape of editor.getDocument().flatten()) {
          if (shape.isContainer) {
            containers++;
          } else {
            counts.set(shape.kind, (counts.get(shape.kind) ?? 0) + 1);
            total++;
          }
        }
        const parts = Array.from(counts, ([kind, count]) => `${kind}: ${count}`);
        parts.push(`(total ${total}, containers ${containers})`);
        return parts.join('  ');
      },
    });
  },
} satisfies PluginModule;
