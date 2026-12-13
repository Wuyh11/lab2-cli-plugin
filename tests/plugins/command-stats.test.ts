import assert from 'node:assert/strict';
import test from 'node:test';
import stats from '../../plugins/command-stats/index.js';
import { DefaultAssembly } from '../../src/assembly/DefaultAssembly.js';
import { Group } from '../../src/kernel/domain/Group.js';

test('stats requires a document, appears in help and can be removed', async () => {
  const { dispatcher, registries } = new DefaultAssembly({ plugins: [stats] });
  assert.match((await dispatcher.dispatch('help'))!, /^stats$/m);
  assert.equal(await dispatcher.dispatch('stats'), "error: no document. use 'init' or 'read' first");
  await dispatcher.dispatch('init');
  assert.equal(await dispatcher.dispatch('stats'), '(total 0, containers 0)');
  assert.equal(await dispatcher.dispatch('stats extra'), 'error: usage: stats');
  registries.commands.unregister('stats');
  assert.equal(await dispatcher.dispatch('stats'), 'error: unknown command: stats');
  assert.doesNotMatch((await dispatcher.dispatch('help'))!, /^stats$/m);
});

test('stats counts composite children in DFS order and ignores the synthetic root', async () => {
  class Composite extends Group { override get kind(): string { return 'box'; } }
  const { editor, dispatcher, registries } = new DefaultAssembly({ plugins: [stats] });
  editor.init();
  editor.create('g', 'group', []);
  const box = new Composite('b');
  box.insert(registries.shapes.create('rect', 'r', ['0', '0', '2', '2']));
  box.insert(registries.shapes.create('circle', 'c', ['1', '1', '1']));
  editor.getDocument().add(box, 'group');
  editor.create('text', 'label', ['1', '1', 'hi']);
  editor.create('rect', 'last', ['1', '1', '2', '2']);
  const before = editor.tree();
  assert.equal(await dispatcher.dispatch('stats'), 'rect: 2  circle: 1  text: 1  (total 4, containers 2)');
  assert.equal(editor.tree(), before);
});

test('stats preserves undo and redo, including an empty group', async () => {
  const { editor, dispatcher } = new DefaultAssembly({ plugins: [stats] });
  editor.init();
  editor.create('g', 'empty', []);
  assert.equal(await dispatcher.dispatch('stats'), '(total 0, containers 1)');
  editor.undo();
  assert.equal(await dispatcher.dispatch('stats'), '(total 0, containers 0)');
  editor.redo();
  assert.equal(await dispatcher.dispatch('stats'), '(total 0, containers 1)');
});
