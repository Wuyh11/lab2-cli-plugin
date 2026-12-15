import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import dir from '../../plugins/command-dir/index.js';
import { DefaultAssembly } from '../../src/assembly/DefaultAssembly.js';
import type { DirectoryEntry, DirectoryReader } from '../../src/kernel/ports/DirectoryReader.js';

function fixture(readEntries: DirectoryReader['readEntries']) {
  return new DefaultAssembly({ plugins: [dir], cwd: () => '/project', directoryReader: { readEntries } });
}

test('dir works before init, sorts independent of input order and preserves hidden names', async () => {
  const entries: DirectoryEntry[] = [
    { name: 'z', kind: 'file' }, { name: 'z-dir', kind: 'directory' },
    { name: '.', kind: 'directory' }, { name: '..', kind: 'directory' },
    { name: '.hidden', kind: 'file' }, { name: 'a', kind: 'directory' },
    { name: 'A', kind: 'file' }, { name: 'link', kind: 'symlink' },
  ];
  const { dispatcher, registries } = fixture(async path => {
    assert.equal(path, '/project');
    return Object.freeze([...entries]);
  });
  const expected = '[DIR]  a\n[DIR]  z-dir\n[FILE] .hidden\n[FILE] A\n[FILE] link\n[FILE] z';
  assert.equal(await dispatcher.dispatch('dir'), expected);
  entries.reverse();
  assert.equal(await dispatcher.dispatch('dir'), expected);
  assert.equal(await dispatcher.dispatch('dir x'), 'error: usage: dir');
  assert.match((await dispatcher.dispatch('help'))!, /^dir$/m);
  registries.commands.unregister('dir');
  assert.equal(await dispatcher.dispatch('dir'), 'error: unknown command: dir');
});

test('dir handles read errors and empty listings without changing history', async () => {
  let fail = true;
  const { editor, dispatcher } = fixture(async () => {
    if (fail) throw new Error('permission denied');
    return [];
  });
  editor.init();
  editor.create('g', 'test', []);
  const tree = editor.tree();
  assert.equal(await dispatcher.dispatch('dir'), 'error: cannot read directory: /project');
  assert.equal(editor.tree(), tree);
  editor.undo();
  fail = false;
  assert.equal(await dispatcher.dispatch('dir'), '(empty directory)');
  assert.equal(editor.getDocument().size, 0);
  editor.redo();
  assert.equal(editor.tree(), tree);
});

test('both CLI assemblies use the real adapter, preserve cwd contents and produce identical bytes', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'svg-commands-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  await mkdir(join(cwd, 'docs'));
  await writeFile(join(cwd, 'docs', 'nested.svg'), '<svg/>');
  await writeFile(join(cwd, '.hidden'), 'unchanged');
  await symlink(join(cwd, 'docs'), join(cwd, 'alias'), 'junction');
  const before = await readdir(cwd);
  const input = await readFile('doc/transcript/commands-session.txt');
  const run = (args: string[]) => spawnSync(process.execPath, [
    '--import', import.meta.resolve('tsx'), resolve('src/main.ts'), ...args,
  ], { cwd, input });
  const a = run([]);
  const b = run(['--config', resolve('plugins.config.json')]);
  assert.equal(a.status, 0, a.stderr.toString());
  assert.equal(b.status, 0, b.stderr.toString());
  assert.deepEqual(a.stdout, b.stdout);
  assert.deepEqual(a.stderr, b.stderr);
  const output = a.stdout.toString();
  assert.doesNotMatch(output, /error:|nested\.svg/);
  assert.equal(output.split('[DIR]  docs\n[FILE] .hidden\n[FILE] alias\n').length, 3);
  assert.equal(output.split('rect: 1  circle: 1  (total 2, containers 1)').length, 3);
  assert.ok(output.includes('rect: 1  (total 1, containers 1)'));
  assert.deepEqual(await readdir(cwd), before);
  assert.equal(await readFile(join(cwd, '.hidden'), 'utf8'), 'unchanged');
  assert.equal(await readFile(join(cwd, 'docs', 'nested.svg'), 'utf8'), '<svg/>');
});
