import type { Command, CommandArguments, CommandExecutionContext } from '../../src/kernel/extension-points/Command.js';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';
  readonly requiresDocument = true;

  execute(args: CommandArguments, { editor }: CommandExecutionContext): string {
    args.count(0);
    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;
    // ISP: inspect via ReadOnlyDocumentView; flatten visits descendants in pre-order excluding root svg.
    for (const shape of editor.getReadOnlyDocument().flatten()) {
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
  }
}
