import assert from 'node:assert/strict';
import test from 'node:test';
import builtinShapes from '../plugins/builtin-shapes/index.js';
import { StatsCommand } from '../plugins/command-stats/StatsCommand.js';
import boxPlugin from '../plugins/shape-box/index.js';
import boxLabelPlugin from '../plugins/tree-box-label/index.js';
import modifiedStarPlugin from '../plugins/tree-modified-star/index.js';
import { Editor } from '../src/kernel/application/Editor.js';
import { MoveOperation } from '../src/kernel/application/operations/MoveOperation.js';
import { Arguments } from '../src/kernel/cli/Arguments.js';
import type { CommandEditorFacade } from '../src/kernel/extension-points/Command.js';
import { KernelRegistries } from '../src/kernel/registries/KernelRegistries.js';
import { MemoryDocumentStore } from './MemoryDocumentStore.js';

function createEnterpriseEditor(options: { maxHistory?: number; maxDecoratorFailures?: number; decorators?: boolean } = {}) {
  const registries = new KernelRegistries('priority', options.maxDecoratorFailures);
  const ctx = registries.createPluginContext();
  builtinShapes.activate(ctx);
  boxPlugin.activate(ctx);
  if (options.decorators) {
    boxLabelPlugin.activate(ctx);
    modifiedStarPlugin.activate(ctx);
  }
  const store = new MemoryDocumentStore(registries.shapes);
  const editor = new Editor(store, registries, options.maxHistory ?? 500);
  editor.init(800, 600);
  return { editor, registries, store };
}

test('change-journal executes in-place and rolls back partial AttributeHandler & scale failures atomically', () => {
  const { editor, registries } = createEnterpriseEditor();
  editor.create('box', 'b1', ['10', '20', '100', '40', 'Init']);
  editor.create('rect', 'r1', ['1e308', '0', '10', '10']);
  editor.group('g1', ['b1', 'r1']);

  const docRef = editor.getDocument();
  const statsBefore = editor.historyStats;

  // 1. Scale overflow mid-traversal must roll back earlier mutated box coordinates in-place
  assert.throws(() => editor.scale('g1', 10), /invalid number/);
  assert.strictEqual(editor.getDocument(), docRef);
  assert.equal(docRef.find('b1-rect').getAttribute('x'), '10');
  assert.equal(docRef.find('b1-rect').getAttribute('width'), '100');
  assert.deepEqual(editor.historyStats, statsBefore);

  // 2. Partial AttributeHandler failure (mutates fill + text, then throws) must roll back without default fallback
  registries.attributeHandlers.register({
    name: 'exploding-box-handler',
    priority: 100,
    handles: (_id, attr, { shape }) => shape.kind === 'box' && attr === 'fill',
    apply(_id, _attr, _value, { shape }) {
      shape.children[0]!.set('fill', '#ff0000');
      shape.children[1]!.set('text', 'Corrupted');
      throw new Error('boom mid-transaction');
    },
  });

  assert.throws(() => editor.set('b1', 'fill', '#00ff00'), /boom mid-transaction/);
  assert.strictEqual(editor.getDocument(), docRef);
  assert.equal(docRef.find('b1-rect').getAttribute('fill'), '#4a90d9');
  assert.equal(docRef.find('b1-label').textContent, 'Init');
  assert.deepEqual(editor.historyStats, statsBefore);
});

test('structural PatchOps undo/redo keep O(1) idIndex and parentIndex 100% consistent', () => {
  const { editor } = createEnterpriseEditor({ decorators: true });
  editor.create('rect', 'r1', ['0', '0', '20', '20']);
  editor.create('circle', 'c1', ['50', '50', '15']);
  editor.create('box', 'b1', ['10', '10', '80', '40', 'Hello']);
  editor.create('text', 't1', ['5', '5', 'World']);
  editor.set('t1', 'text', 'Updated');
  editor.set('b1', 'label', 'Renamed');
  editor.group('g1', ['r1', 'c1']);
  editor.group('g2', ['g1', 'b1']);
  editor.addTo('g1', 't1');
  editor.front('r1');
  editor.back('r1');
  editor.ungroup('g1');
  editor.delete('b1');

  const finalTree = editor.tree();
  const finalSize = editor.getDocument().size;
  const steps = editor.historyStats.undoDepth;
  assert.equal(steps, 13);
  assert.equal(finalSize, 4); // g2, r1, c1, t1

  // Undo all 13 operations back to empty document
  for (let i = 0; i < steps; i++) editor.undo();
  assert.equal(editor.getDocument().size, 0);
  assert.equal(editor.getDocument().tryFind('r1'), undefined);
  assert.equal(editor.historyStats.undoDepth, 0);
  assert.equal(editor.historyStats.redoDepth, 13);

  // Redo all 13 operations forward
  for (let i = 0; i < steps; i++) editor.redo();
  assert.equal(editor.tree(), finalTree);
  assert.equal(editor.getDocument().size, finalSize);
  assert.equal(editor.getDocument().parentOf(editor.getDocument().find('t1')).id, 'g2');
  assert.equal(editor.getDocument().tryFind('b1'), undefined);
  assert.equal(editor.getDocument().tryFind('b1-rect'), undefined);
  assert.equal(editor.getDocument().find('t1').textContent, 'Updated');
});

test('bounded CommandHistory evicts oldest entries cleanly and validates capacity', () => {
  assert.throws(() => createEnterpriseEditor({ maxHistory: 0 }), /positive integer/);
  assert.throws(() => createEnterpriseEditor({ maxHistory: -5 }), /positive integer/);

  const { editor } = createEnterpriseEditor({ maxHistory: 3 });
  editor.create('rect', 'r1', ['0', '0', '10', '10']);
  editor.move('r1', 10, 0);
  editor.move('r1', 10, 0);
  editor.move('r1', 10, 0);
  editor.move('r1', 10, 0);

  assert.equal(editor.historyStats.undoDepth, 3);
  assert.equal(editor.historyStats.maxEntries, 3);
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '40');

  editor.undo();
  editor.undo();
  editor.undo();
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '10');
  assert.throws(() => editor.undo(), /nothing to undo/);

  editor.redo();
  editor.redo();
  editor.redo();
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '40');
});

test('time-window coalescing folds consecutive keyed edits into one undo unit', () => {
  const { editor } = createEnterpriseEditor();
  editor.create('rect', 'r1', ['0', '0', '20', '20']);

  const baseTime = 1_700_000_000_000;
  editor.execute(new MoveOperation('r1', 5, 0), { coalesceKey: 'move:r1', coalesceWindowMs: 300, now: baseTime });
  editor.execute(new MoveOperation('r1', 5, 0), { coalesceKey: 'move:r1', coalesceWindowMs: 300, now: baseTime + 100 });
  editor.execute(new MoveOperation('r1', 5, 0), { coalesceKey: 'move:r1', coalesceWindowMs: 300, now: baseTime + 250 });

  // 1 create + 1 coalesced move group = 2 undo entries
  assert.equal(editor.historyStats.undoDepth, 2);
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '15');

  // Outside window creates a new undo entry
  editor.execute(new MoveOperation('r1', 10, 0), { coalesceKey: 'move:r1', coalesceWindowMs: 300, now: baseTime + 700 });
  assert.equal(editor.historyStats.undoDepth, 3);
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '25');

  // Different key within window creates a separate undo entry
  editor.execute(new MoveOperation('r1', 0, 10), { coalesceKey: 'move:r1:y', coalesceWindowMs: 300, now: baseTime + 750 });
  assert.equal(editor.historyStats.undoDepth, 4);

  // Undo collapses all 3 coalesced deltas in a single step
  editor.undo(); // y back to 0
  editor.undo(); // x back to 15
  editor.undo(); // x back to 0 (all 3 coalesced moves undone together!)
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '0');
  assert.equal(editor.getDocument().find('r1').getAttribute('y'), '0');

  // Redo replays all 3 coalesced deltas in one step
  editor.redo();
  assert.equal(editor.getDocument().find('r1').getAttribute('x'), '15');
});

test('TreeDecoratorRegistry isolates faulty decorators and trips circuit breaker', () => {
  const { editor, registries } = createEnterpriseEditor({ maxDecoratorFailures: 3, decorators: true });
  let flakyCalls = 0;

  registries.treeDecorators.register({
    name: 'flaky-decorator',
    decorateShape() {
      flakyCalls++;
      throw new Error(`crash #${flakyCalls}`);
    },
  });

  editor.create('box', 'b1', ['0', '0', '10', '10', 'Safe']);
  editor.create('rect', 'r1', ['10', '10', '5', '5']);

  // First tree renders 4 shapes (b1, b1_bg, b1_label, r1): flaky throws 3 times and trips on the 3rd!
  const tree1 = editor.tree();
  assert.match(tree1, /g#b1.*\(box\) \*/);
  assert.match(tree1, /rect#r1 .*\*/);
  assert.equal(flakyCalls, 3);
  assert.equal(registries.treeDecorators.isTripped('flaky-decorator'), true);

  // Subsequent tree() calls must NOT invoke the tripped decorator again
  editor.tree();
  assert.equal(flakyCalls, 3);

  const diagnostics = registries.treeDecorators.getDiagnostics();
  assert.equal(diagnostics.length, 3);
  assert.equal(diagnostics[2]?.decoratorName, 'flaky-decorator');
  assert.equal(diagnostics[2]?.hook, 'decorateShape');
  assert.equal(diagnostics[2]?.tripped, true);

  // Unregister clears breaker state
  assert.equal(registries.treeDecorators.unregister('flaky-decorator'), true);
  assert.equal(registries.treeDecorators.isTripped('flaky-decorator'), false);
});

test('ModifiedStarDecorator tracks incremental dirty propagation, O(1) revision clean, manual revert, and canvas', async () => {
  const { editor } = createEnterpriseEditor({ decorators: true });
  editor.create('rect', 'r1', ['10', '20', '30', '40']);
  editor.create('rect', 'r2', ['50', '60', '10', '10']);
  editor.group('g1', ['r1']);
  await editor.save('scene.svg');
  assert.doesNotMatch(editor.tree(), /\*/);

  // Edit r1 -> marks r1, g1, and root, but NOT r2
  editor.move('r1', 15, 0);
  const dirtyTree = editor.tree();
  assert.match(dirtyTree, /svg \(800x600\) \*/);
  assert.match(dirtyTree, /g#g1 \*/);
  assert.match(dirtyTree, /rect#r1 .*\*/);
  assert.doesNotMatch(dirtyTree, /rect#r2 .*\*/);

  // Manual revert to exact saved coordinates clears '*' even at a new revisionId!
  editor.move('r1', -15, 0);
  assert.doesNotMatch(editor.tree(), /\*/);

  // Undo back to dirty, then undo back to save point -> O(1) revision clean
  editor.undo();
  assert.match(editor.tree(), /rect#r1 .*\*/);
  editor.undo();
  assert.doesNotMatch(editor.tree(), /\*/);

  // Canvas resize marks root '*', resizing back clears '*'
  editor.canvas(1024, 768);
  assert.match(editor.tree(), /svg \(1024x768\) \*/);
  editor.canvas(800, 600);
  assert.doesNotMatch(editor.tree(), /\*/);
});

test('StatsCommand respects ISP by using ReadOnlyDocumentView without calling getDocument()', () => {
  const { editor } = createEnterpriseEditor();
  editor.create('rect', 'r1', ['0', '0', '10', '10']);
  editor.create('box', 'b1', ['0', '0', '20', '20', 'Hi']);

  const readOnlyFacade: CommandEditorFacade = {
    ...editor,
    getDocument(): never {
      throw new Error('ISP violation: StatsCommand must not call mutable getDocument()');
    },
    getReadOnlyDocument: () => editor.getReadOnlyDocument(),
  };

  const command = new StatsCommand();
  const output = command.execute(new Arguments([]), {
    editor: readOnlyFacade,
    commands: [command],
    cwd: () => process.cwd(),
  });
  assert.equal(output, 'rect: 2  text: 1  (total 3, containers 1)');
});

test('enterprise scale benchmark: 2,000-node document with 100 edits + 100 undos + 100 redos runs rapidly', async () => {
  const { editor } = createEnterpriseEditor({ decorators: true });
  const startMs = performance.now();

  // Build 2,000 shapes: 200 groups, each with 9 rects (= 2,000 elements total)
  const doc = editor.getDocument();
  const registries = new KernelRegistries();
  builtinShapes.activate(registries.createPluginContext());
  for (let g = 0; g < 200; g++) {
    const groupId = `g${g}`;
    doc.add(registries.shapes.create('g', groupId, []));
    for (let r = 0; r < 9; r++) {
      doc.add(registries.shapes.create('rect', `r${g}_${r}`, [String(r * 10), String(g * 10), '8', '8']), groupId);
    }
  }
  await editor.save('large-scene.svg');
  assert.equal(editor.getDocument().size, 2000);

  // 100 incremental edits + 100 undos + 100 redos
  for (let i = 0; i < 100; i++) {
    editor.move(`r${i}_0`, 5, 5);
  }
  assert.equal(editor.historyStats.undoDepth, 100);
  // Each move on a rect records only 2 setAttr ops (x, y) => 200 ops total, zero full clones!
  assert.equal(editor.historyStats.totalRecordedOps, 200);

  for (let i = 0; i < 100; i++) editor.undo();
  assert.doesNotMatch(editor.tree(), /\*/);

  for (let i = 0; i < 100; i++) editor.redo();
  assert.equal(editor.getDocument().find('r99_0').getAttribute('x'), '5');
  assert.match(editor.tree(), /rect#r99_0 .*\*/);

  const elapsedMs = performance.now() - startMs;
  assert.ok(elapsedMs < 2000, `expected < 2000ms for 2,000-node journal benchmark, got ${elapsedMs.toFixed(1)}ms`);
});
