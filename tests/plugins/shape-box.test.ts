import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import boxPlugin, { BoxShape } from '../../plugins/shape-box/index.js';
import { BoxPart } from '../../plugins/shape-box/BoxPart.js';
import { Editor } from '../../src/kernel/application/Editor.js';
import { Group } from '../../src/kernel/domain/Group.js';
import type { AttributeHandler } from '../../src/kernel/extension-points/AttributeHandler.js';
import { KernelRegistries } from '../../src/kernel/registries/KernelRegistries.js';
import { MemoryDocumentStore } from '../MemoryDocumentStore.js';

const params = ['120', '100', '160', '60', '开始'];

function setup(enabled = true) {
  const registries = new KernelRegistries();
  if (enabled) boxPlugin.activate(registries.createPluginContext());
  const store = new MemoryDocumentStore(registries.shapes);
  const editor = new Editor(store, registries);
  editor.init();
  const find = (id: string) => editor.getDocument().find(id);
  return { editor, registries, store, find };
}

// Supply only the XML primitives used by these fixtures. No assembly or other plugin is needed.
function xmlEditor(enabled = true) {
  const fixture = setup(enabled);
  for (const tag of ['g', 'rect', 'text'] as const) {
    const build = (id: string) => tag === 'g' ? new Group(id) : new BoxPart(id, tag);
    fixture.registries.shapes.register({ name: tag, tag, createEmpty: build, create: build });
  }
  return fixture;
}

test('box registers exactly the declared provider and handlers in isolation', () => {
  const { registries, editor, find } = setup();
  const manifest = JSON.parse(readFileSync(new URL('../../plugins/shape-box/package.json', import.meta.url), 'utf8'));
  assert.equal(manifest.name, boxPlugin.name);
  assert.deepEqual(manifest.contributes, boxPlugin.contributes);
  assert.deepEqual(registries.shapes.list().map(p => p.name), ['box']);
  assert.deepEqual(registries.attributeHandlers.list().map(h => h.name), ['box-fill', 'box-label']);
  assert.equal(editor.create('box', 'n1', params), 'box#n1 created (g#n1 + rect#n1-rect + text#n1-label)');
  assert.ok(find('n1') instanceof BoxShape);
  assert.equal(find('n1').kind, 'box');
  assert.equal(find('n1').tag, 'g');
  assert.deepEqual(find('n1').children.map(s => s.id), ['n1-rect', 'n1-label']);
  assert.equal(find('n1-rect').getAttribute('fill'), '#4a90d9');
  assert.equal(find('n1-label').getAttribute('x'), '140');
  assert.equal(find('n1-label').getAttribute('y'), '135');
  assert.equal(find('n1-label').textContent, '开始');
});

test('invalid arguments and each global id collision fail before inserting any part', () => {
  const { editor } = setup();
  assert.throws(() => editor.create('box', 'n', params.slice(0, 4)), /usage: create box/);
  assert.throws(() => editor.create('box', 'n', [...params, 'extra']), /usage: create box/);
  assert.throws(() => editor.create('box', 'n', ['a', '0', '10', '1', '']), /invalid number/);
  assert.throws(() => editor.create('box', 'n', ['0', '0', '-1', '1', '']), /width must be non-negative/);
  assert.equal(editor.getDocument().size, 0);
  for (const id of ['n', 'n-rect', 'n-label']) {
    editor.init();
    editor.create('box', 'parent', params);
    editor.create('box', id, params, 'parent');
    const before = editor.tree();
    assert.throws(() => editor.create('box', 'n', params), { message: `id already exists: ${id}` });
    assert.equal(editor.tree(), before);
    editor.undo();
    assert.equal(editor.getDocument().size, 3);
  }
});

test('nested boxes move, group and delete as subtrees and survive history cloning', () => {
  const { editor, find } = setup();
  editor.create('box', 'outer', params);
  editor.create('box', 'inner', params, 'outer');
  editor.group('flow', ['outer']);
  editor.move('outer', 10, -5);
  for (const id of ['outer', 'inner']) {
    assert.equal(find(`${id}-rect`).getAttribute('x'), '130');
    assert.equal(find(`${id}-label`).getAttribute('y'), '130');
  }
  editor.undo();
  assert.equal(find('inner-label').getAttribute('y'), '135');
  editor.redo();
  const before = editor.tree();
  editor.delete('outer');
  assert.equal(editor.getDocument().size, 1);
  editor.undo();
  assert.equal(editor.tree(), before);
  assert.ok(find('inner') instanceof BoxShape);
  editor.delete('inner');
  assert.equal(find('outer').children.length, 2);
});

test('required parts cannot be detached, even by regrouping, but can be reordered', () => {
  const { editor, find } = setup();
  editor.create('box', 'n', params);
  editor.create('box', 'other', params);
  editor.group('flow', ['n']);
  const before = editor.tree();
  assert.throws(() => editor.ungroup('n'), /cannot ungroup composite shape: n/);
  for (const id of ['n-rect', 'n-label']) {
    assert.throws(() => editor.delete(id), /cannot remove required child/);
    assert.throws(() => editor.addTo('other', id), /cannot remove required child/);
    assert.throws(() => editor.group('split', [id]), /cannot remove required child/);
    assert.equal(editor.tree(), before);
  }
  editor.front('n-rect');
  editor.set('n', 'label', 'changed');
  assert.equal(find('n').children[0]?.textContent, 'changed');
});

test('fill and label each occupy one undo unit, unmatched attributes use the ordinary whitelist', () => {
  const { editor, find } = setup();
  editor.create('box', 'n1', params);
  const initial = editor.tree();
  assert.equal(editor.set('n1', 'fill', '#f5a623'), 'box#n1 fill propagated to n1-rect');
  assert.equal(find('n1').getAttribute('fill'), undefined);
  assert.equal(find('n1-rect').getAttribute('fill'), '#f5a623');
  const filled = editor.tree();
  editor.undo();
  assert.equal(editor.tree(), initial);
  editor.redo();
  assert.equal(editor.tree(), filled);
  assert.equal(editor.set('n1', 'label', '处理数据 v2'), 'box#n1 label updated: "处理数据 v2"');
  assert.equal(find('n1-label').textContent, '处理数据 v2');
  editor.undo();
  assert.equal(editor.tree(), filled);
  editor.redo();
  assert.equal(find('n1-label').textContent, '处理数据 v2');
  editor.set('n1-rect', 'fill', 'red');
  assert.equal(find('n1-rect').getAttribute('fill'), 'red');
  assert.throws(() => editor.set('n1-rect', 'label', 'x'), /unknown attribute: label/);
});

test('highest priority wins once, a tie rejects the edit, multi-part edits undo together', () => {
  const { editor, registries } = setup();
  editor.create('box', 'n', params);
  const before = editor.tree();
  const override: AttributeHandler = {
    name: 'theme', priority: 1,
    handles: (id, attr) => id === 'n' && attr === 'fill',
    apply(_id, _attr, value, { document }) {
      document.find('n-rect').set('stroke', value);
      document.find('n-label').set('text', value);
    },
  };
  registries.attributeHandlers.register(override);
  editor.set('n', 'fill', 'red');
  const after = editor.tree();
  assert.match(after, /fill=#4a90d9 stroke=red/);
  assert.match(after, /"red"/);
  editor.undo();
  assert.equal(editor.tree(), before);
  registries.attributeHandlers.register({ ...override, name: 'tie' });
  assert.throws(() => editor.set('n', 'fill', 'green'), /ambiguous attribute handler conflict for n.fill: theme, tie/);
  assert.equal(editor.tree(), before);
  editor.redo();
  assert.equal(editor.tree(), after);
});

test('a partial failure cannot fall back to ordinary fill or change either history stack', () => {
  const { editor, registries, find } = setup();
  editor.create('box', 'n', params);
  editor.set('n', 'label', 'later');
  editor.undo();
  const before = editor.tree();
  registries.attributeHandlers.register({
    name: 'broken', priority: 10,
    handles: (_id, attr) => attr === 'fill',
    apply(_id, _attr, value, { document }) {
      document.find('n-rect').set('fill', value);
      throw new Error('failed after first write');
    },
  });
  assert.throws(() => editor.set('n', 'fill', 'red'), /failed after first write/);
  assert.equal(editor.tree(), before);
  assert.equal(find('n').getAttribute('fill'), undefined);
  editor.undo();
  assert.equal(editor.getDocument().size, 0);
  editor.redo();
  editor.redo();
  assert.equal(find('n-label').textContent, 'later');
  assert.throws(() => editor.redo(), /nothing to redo/);
});

test('SVG round trip preserves order, nested boxes and escaped text, or degrades without the plugin', async () => {
  const { editor, find, store } = xmlEditor();
  editor.create('box', 'n', params);
  editor.create('box', 'inner', params, 'n');
  editor.set('n', 'label', '<A & B>');
  editor.set('n', 'stroke', 'black');
  editor.back('n-label');
  const before = editor.tree();
  await editor.save('ok.svg');
  const xml = store.get('ok.svg')!;
  assert.match(xml, /<g id="n" stroke="black" data-kind="box">/);
  assert.match(xml, /&lt;A &amp; B&gt;/);
  await editor.read('ok.svg');
  assert.equal(editor.tree(), before);
  assert.equal(find('inner').kind, 'box');
  editor.set('n', 'fill', 'green');
  assert.equal(find('n-rect').getAttribute('fill'), 'green');
  const plain = xmlEditor(false);
  plain.store.put('plain.svg', xml);
  await plain.editor.read('plain.svg');
  assert.equal(plain.find('n').kind, 'g');
  assert.equal(plain.find('inner').kind, 'g');
  assert.equal(plain.find('n-label').textContent, '<A & B>');
  assert.throws(() => plain.editor.set('n', 'label', 'x'), /unknown attribute: label/);
  plain.editor.delete('n-rect');
});

test('invalid or duplicate parts reject the entire read and preserve document and history', async () => {
  const { editor, store, find } = xmlEditor();
  editor.create('box', 'keep', params);
  editor.set('keep', 'label', 'redo me');
  editor.undo();
  const before = editor.tree();
  const rect = '<rect id="n-rect"/>';
  const label = '<text id="n-label">A</text>';
  for (const parts of [rect, label, rect + '<rect id="n-label"/>', '<text id="n-rect"/>' + label,
    rect + '<g id="wrapper">' + label + '</g>', rect + label + rect]) {
    store.put('bad.svg', `<svg><g id="valid"/><g id="n" data-kind="box">${parts}</g></svg>`);
    await assert.rejects(editor.read('bad.svg'), parts === rect + label + rect ? /id already exists/ : /invalid box n/);
    assert.equal(editor.tree(), before);
  }
  editor.undo();
  assert.equal(editor.getDocument().size, 0);
  editor.redo();
  editor.redo();
  assert.equal(find('keep-label').textContent, 'redo me');
});
