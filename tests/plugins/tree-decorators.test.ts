import assert from 'node:assert/strict';
import test from 'node:test';
import boxPlugin from '../../plugins/shape-box/index.js';
import boxLabel from '../../plugins/tree-box-label/index.js';
import modifiedStar from '../../plugins/tree-modified-star/index.js';
import { Editor } from '../../src/kernel/application/Editor.js';
import { Group } from '../../src/kernel/domain/Group.js';
import { KernelRegistries } from '../../src/kernel/registries/KernelRegistries.js';
import { MemoryDocumentStore } from '../MemoryDocumentStore.js';

function fixture(box = false, star = false) {
  const registries = new KernelRegistries();
  registries.shapes.register({ name: 'g', tag: 'g', createEmpty: id => new Group(id), create: id => new Group(id) });
  if (box) boxLabel.activate(registries.createPluginContext());
  if (star) modifiedStar.activate(registries.createPluginContext());
  const editor = new Editor(new MemoryDocumentStore(registries.shapes), registries);
  editor.init();
  return editor;
}

test('new, save, edit, undo to save point, redo', async () => {
  const editor = fixture(false, true);
  editor.create('g', 'a', []);
  assert.match(editor.tree(), /svg \(800x600\) \*/);
  assert.match(editor.tree(), /g#a \*/);
  await editor.save('test.svg');
  assert.doesNotMatch(editor.tree(), /\*/);
  editor.create('g', 'b', [], 'a');
  assert.match(editor.tree(), /g#a \*/);
  assert.match(editor.tree(), /g#b \*/);
  editor.undo();
  assert.doesNotMatch(editor.tree(), /\*/);
  editor.redo();
  assert.match(editor.tree(), /g#b \*/);
  editor.init();
  assert.doesNotMatch(editor.tree(), /\*/);
});

test('independent labels, registration order and undecorated bytes', () => {
  const bare = fixture();
  const labeled = fixture(true, false);
  const both = fixture(true, true);
  for (const editor of [bare, labeled, both]) editor.create('g', 'a', []);
  assert.equal(bare.tree(), 'svg (800x600)\n└── g#a');
  assert.equal(labeled.tree(), bare.tree());
  assert.match(both.tree(), /g#a \*/);
});

test('box label appears alone and before star when both are enabled', () => {
  const registries = new KernelRegistries();
  boxPlugin.activate(registries.createPluginContext());
  boxLabel.activate(registries.createPluginContext());
  modifiedStar.activate(registries.createPluginContext());
  const editor = new Editor(new MemoryDocumentStore(registries.shapes), registries);
  editor.init();
  editor.create('box', 'b', ['0', '0', '10', '10', 'label']);
  assert.match(editor.tree(), /g#b.*\(box\) \*/);
  registries.treeDecorators.unregister('modified-star');
  assert.match(editor.tree(), /g#b.*\(box\)/);
  assert.doesNotMatch(editor.tree(), /\*/);
});
