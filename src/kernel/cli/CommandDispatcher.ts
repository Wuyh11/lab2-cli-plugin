import type { Editor } from '../application/Editor.js';
import type { DirectoryReader } from '../ports/DirectoryReader.js';
import type { CommandRegistry } from '../registries/CommandRegistry.js';
import { Arguments } from './Arguments.js';
import { Tokenizer } from './Tokenizer.js';

export interface CommandDispatcherOptions {
  readonly directoryReader?: DirectoryReader;
  readonly cwd?: () => string;
}

export class CommandDispatcher {
  private readonly tokenizer = new Tokenizer();
  private readonly directoryReader?: DirectoryReader;
  private readonly cwd: () => string;

  constructor(
    private readonly editor: Editor,
    private readonly commands: CommandRegistry,
    options: CommandDispatcherOptions = {},
  ) {
    this.directoryReader = options.directoryReader;
    this.cwd = options.cwd ?? (() => process.cwd());
  }

  async dispatch(line: string): Promise<string | undefined> {
    try {
      const tokens = this.tokenizer.tokenize(line);
      if (!tokens.length) return undefined;
      const name = tokens[0]!.value;
      const command = this.commands.get(name);
      if (!command) throw new Error(`unknown command: ${name}`);
      if (command.requiresDocument) this.editor.requireDocument();
      return await command.execute(new Arguments(tokens.slice(1), command.syntax), {
        editor: this.editor,
        commands: this.commands.list(),
        directoryReader: this.directoryReader,
        cwd: this.cwd,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `error: ${message.replace(/[\r\n]+/g, ' ')}`;
    }
  }
}
