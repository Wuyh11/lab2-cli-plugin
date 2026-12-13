import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createConfiguredAssembly } from '../../src/assembly/ConfiguredAssembly.js';

type Entry = { module: string; enabled?: boolean; options?: Record<string, unknown> };

async function fixture(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'svg-loader-'));
  try { await run(root); } finally { await rm(root, { recursive: true, force: true }); }
}

async function plugin(root: string, folder: string, source: string, contributes: Record<string, string[]>, name = folder): Promise<string> {
  const directory = join(root, folder);
  await mkdir(directory);
  await writeFile(join(directory, 'package.json'), JSON.stringify({ name, type: 'module', contributes }));
  await writeFile(join(directory, 'index.js'), source);
  return `./${folder}/index.js`;
}

async function config(root: string, entries: Entry[]): Promise<string> {
  const path = join(root, 'plugins.config.json');
  await writeFile(path, JSON.stringify({ plugins: entries }));
  return path;
}

const command = (name: string) => `ctx.registerCommand({ name: '${name}', syntax: '${name}', requiresDocument: false, execute: () => '${name}' });`;

test('relative modules load in order and options reach activate; disabled entries never evaluate', async () => fixture(async root => {
  const first = await plugin(root, 'first', `export default { name: 'first', activate(ctx) { ${command('first')} } };`, { commands: ['first'] });
  const second = await plugin(root, 'second', `export default { name: 'second', activate(ctx, options) { ctx.registerCommand({ name: 'second', syntax: 'second', requiresDocument: false, execute: () => options.label }); } };`, { commands: ['second'] });
  const disabled = await plugin(root, 'disabled', "throw new Error('must not evaluate');", {});
  const assembly = await createConfiguredAssembly(await config(root, [
    { module: first }, { module: disabled, enabled: false }, { module: second, options: { label: 'passed' } },
  ]));
  assert.deepEqual(assembly.errors, []);
  assert.deepEqual(assembly.registries.commands.list().map(item => item.name), ['first', 'second']);
  assert.equal(await assembly.dispatcher.dispatch('second'), 'passed');
}));

test('missing module uses exact error and later plugins still load', async () => fixture(async root => {
  const good = await plugin(root, 'good', `export default { name: 'good', activate(ctx) { ${command('good')} } };`, { commands: ['good'] });
  const assembly = await createConfiguredAssembly(await config(root, [{ module: './missing/index.js' }, { module: good }]));
  assert.deepEqual(assembly.errors, ['error: plugin not found: ./missing/index.js']);
  assert.equal(await assembly.dispatcher.dispatch('good'), 'good');
}));

test('module without default export uses exact error', async () => fixture(async root => {
  const path = await plugin(root, 'named', 'export const plugin = {};', {});
  const assembly = await createConfiguredAssembly(await config(root, [{ module: path }]));
  assert.deepEqual(assembly.errors, [`error: plugin has no default export: ${path}`]);
}));

test('manifest mismatch rolls back command and shape registrations', async () => fixture(async root => {
  const path = await plugin(root, 'mismatch', `export default { name: 'mismatch', activate(ctx) { ${command('ghost')} ctx.registerShape({ name: 'ghost-shape' }); } };`, { commands: ['other'], shapes: ['ghost-shape'] });
  const assembly = await createConfiguredAssembly(await config(root, [{ module: path }]));
  assert.match(assembly.errors[0]!, /^error: plugin manifest mismatch: mismatch \(declared: .*registered: .*\)$/);
  assert.equal(assembly.registries.commands.has('ghost'), false);
  assert.equal(assembly.registries.shapes.has('ghost-shape'), false);
}));

test('activation error rolls back all staged registrations and retains prior plugin', async () => fixture(async root => {
  const good = await plugin(root, 'good', `export default { name: 'good', activate(ctx) { ${command('good')} } };`, { commands: ['good'] });
  const bad = await plugin(root, 'bad', `export default { name: 'bad', activate(ctx) { ${command('ghost')} ctx.registerShape({ name: 'ghost-shape' }); throw new Error('boom'); } };`, { commands: ['ghost'], shapes: ['ghost-shape'] });
  const assembly = await createConfiguredAssembly(await config(root, [{ module: good }, { module: bad }]));
  assert.deepEqual(assembly.errors, ['error: plugin failed to activate: bad (boom)']);
  assert.equal(assembly.registries.commands.has('ghost'), false);
  assert.equal(assembly.registries.shapes.has('ghost-shape'), false);
  assert.equal(await assembly.dispatcher.dispatch('good'), 'good');
}));

test('existing and internal duplicate registrations use exact error and roll back', async () => fixture(async root => {
  const good = await plugin(root, 'good', `export default { name: 'good', activate(ctx) { ${command('same')} } };`, { commands: ['same'] });
  const duplicate = await plugin(root, 'duplicate', `export default { name: 'duplicate', activate(ctx) { ${command('new')} ${command('same')} } };`, { commands: ['new', 'same'] });
  const internal = await plugin(root, 'internal', `export default { name: 'internal', activate(ctx) { ${command('twice')} ${command('twice')} } };`, { commands: ['twice'] });
  const assembly = await createConfiguredAssembly(await config(root, [{ module: good }, { module: duplicate }, { module: internal }]));
  assert.deepEqual(assembly.errors, [
    'error: duplicate registration: commands/same',
    'error: duplicate registration: commands/twice',
  ]);
  assert.equal(assembly.registries.commands.has('new'), false);
  assert.equal(assembly.registries.commands.has('twice'), false);
  assert.equal(await assembly.dispatcher.dispatch('same'), 'same');
}));

test('existing module with missing dependency is activation failure, not plugin not found', async () => fixture(async root => {
  const path = await plugin(root, 'broken', "import './missing-dependency.js'; export default { name: 'broken', activate() {} };", {});
  const assembly = await createConfiguredAssembly(await config(root, [{ module: path }]));
  assert.match(assembly.errors[0]!, /^error: plugin failed to activate: broken \(/);
  assert.doesNotMatch(assembly.errors[0]!, /plugin not found/);
}));

test('invalid config reports exact error and starts default builtins', async () => fixture(async root => {
  const path = join(root, 'invalid.json');
  await writeFile(path, '{"plugins": "wrong"}');
  const assembly = await createConfiguredAssembly(path, { includeBuiltins: false });
  assert.deepEqual(assembly.errors, ['error: invalid plugin config']);
  assert.equal(await assembly.dispatcher.dispatch('init'), 'canvas 800x600 created');
}));

test('CLI prints loader errors and continues accepting commands', async () => fixture(async root => {
  const path = await config(root, [{ module: './missing/index.js' }]);
  const run = spawnSync(process.execPath, ['--import', 'tsx', resolve('src/main.ts'), '--config', path], {
    input: 'help\n', encoding: 'utf8', cwd: resolve('.'),
  });
  assert.equal(run.status, 0);
  assert.equal(run.stdout, 'error: plugin not found: ./missing/index.js\nerror: unknown command: help\n');
}));

test('relative directory module resolves package main and nearest manifest cleanly', async () => fixture(async root => {
  const directory = join(root, 'dir-plugin');
  await mkdir(directory);
  await writeFile(join(directory, 'package.json'), JSON.stringify({
    name: 'dir-plugin',
    type: 'module',
    main: './entry.js',
    contributes: { commands: ['hello'] },
  }));
  await writeFile(join(directory, 'entry.js'), `export default { name: 'dir-plugin', activate(ctx) { ${command('hello')} } };`);
  const assembly = await createConfiguredAssembly(await config(root, [{ module: './dir-plugin' }]));
  assert.deepEqual(assembly.errors, []);
  assert.equal(await assembly.dispatcher.dispatch('hello'), 'hello');
}));
