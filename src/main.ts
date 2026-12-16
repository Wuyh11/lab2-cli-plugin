import { DefaultAssembly } from './assembly/DefaultAssembly.js';
import { createConfiguredAssembly } from './assembly/ConfiguredAssembly.js';
import { Repl } from './kernel/cli/Repl.js';

const configIndex = process.argv.indexOf('--config');
const assembly = configIndex < 0
  ? new DefaultAssembly({ plugins: [
      (await import('../plugins/command-stats/index.js')).default,
      (await import('../plugins/command-dir/index.js')).default,
      (await import('../plugins/shape-box/index.js')).default,
      (await import('../plugins/tree-box-label/index.js')).default,
      (await import('../plugins/tree-modified-star/index.js')).default,
    ] })
  : process.argv[configIndex + 1]
    ? await createConfiguredAssembly(process.argv[configIndex + 1]!)
    : new DefaultAssembly();
if (configIndex >= 0 && !process.argv[configIndex + 1]) assembly.errors.unshift('error: invalid plugin config');
for (const error of assembly.errors) process.stdout.write(`${error}\n`);
await new Repl(
  assembly.dispatcher,
  process.stdin,
  process.stdout,
  Boolean(process.stdin.isTTY && process.stdout.isTTY),
).run();
