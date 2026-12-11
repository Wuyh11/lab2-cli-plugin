import { DefaultAssembly } from './assembly/DefaultAssembly.js';
import { Repl } from './kernel/cli/Repl.js';

const assembly = new DefaultAssembly();
await new Repl(
  assembly.dispatcher,
  process.stdin,
  process.stdout,
  Boolean(process.stdin.isTTY && process.stdout.isTTY),
).run();
