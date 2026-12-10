import type { Command } from '../extension-points/Command.js';
import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';

export class CommandRegistry {
  private readonly commands = new Map<string, Command>();

  register(command: Command): void {
    if (!command.name.trim()) throw new Error('invalid command name');
    if (this.commands.has(command.name)) {
      throw new DuplicateRegistrationError('commands', command.name);
    }
    this.commands.set(command.name, command);
  }

  unregister(name: string): boolean {
    return this.commands.delete(name);
  }

  has(name: string): boolean {
    return this.commands.has(name);
  }

  get(name: string): Command | undefined {
    return this.commands.get(name);
  }

  list(): readonly Command[] {
    return [...this.commands.values()];
  }
}
