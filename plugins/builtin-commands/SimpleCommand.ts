import type {
  Command,
  CommandArguments,
  CommandExecutionContext,
} from '../../src/kernel/extension-points/Command.js';

export type CommandHandler = (
  args: CommandArguments,
  context: CommandExecutionContext,
) => string | Promise<string>;

export class SimpleCommand implements Command {
  constructor(
    readonly name: string,
    readonly syntax: string,
    readonly requiresDocument: boolean,
    private readonly handler: CommandHandler,
  ) {}

  execute(args: CommandArguments, context: CommandExecutionContext): string | Promise<string> {
    return this.handler(args, context);
  }
}
