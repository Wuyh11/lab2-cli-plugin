import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DefaultAssembly } from '../src/assembly/DefaultAssembly.js';
import { Editor } from '../src/kernel/application/Editor.js';
import { CommandDispatcher } from '../src/kernel/cli/CommandDispatcher.js';
import { Group } from '../src/kernel/domain/Group.js';
import { Shape } from '../src/kernel/domain/Shape.js';
import type { AttributeHandler } from '../src/kernel/extension-points/AttributeHandler.js';
import type { Command } from '../src/kernel/extension-points/Command.js';
import type { ShapeProvider } from '../src/kernel/extension-points/ShapeProvider.js';
import type { DocumentEvent, TreeDecorator } from '../src/kernel/extension-points/TreeDecorator.js';
import { FsDirectoryAdapter } from '../src/kernel/infrastructure/FsDirectoryAdapter.js';
import { SvgCodec } from '../src/kernel/infrastructure/SvgCodec.js';
import { DuplicateRegistrationError } from '../src/kernel/registries/DuplicateRegistrationError.js';
import { KernelRegistries } from '../src/kernel/registries/KernelRegistries.js';
import { MemoryDocumentStore } from './MemoryDocumentStore.js';

class StubComposite extends Group {
  constructor(id: string) { super(id); }
  override get kind(): string { return 'stub-composite'; }
  protected override blank(): StubComposite { return new StubComposite(this.id); }
  override canUngroup(): boolean { return false; }
  override getSerializationAttributes(): ReadonlyMap<string, string> {
    const merged = new Map(this.getAttributes());
    merged.set('data-kind', 'stub-composite');
    return merged;
  }
  protected override validateChildRemoval(child: Shape): void {
    if (child.id === `${this.id}-core`) {
      throw new Error(`cannot remove required child: ${child.id}`);
    }
  }
}

test('kernel starts cleanly with zero plugins registered and reports unknown commands', async () => {
  const assembly = new DefaultAssembly({ includeBuiltins: false });
  assert.equal(await assembly.dispatcher.dispatch('help'), 'error: unknown command: help');
  assert.equal(await assembly.dispatcher.dispatch('stats'), 'error: unknown command: stats');
});

test('registries reject duplicate registrations with verbatim error message', () => {
  const registries = new KernelRegistries();
  const cmd: Command = { name: 'ping', syntax: 'ping', requiresDocument: false, execute: () => 'pong' };
  registries.commands.register(cmd);
  assert.throws(() => registries.commands.register(cmd), (error: unknown) => {
    assert.ok(error instanceof DuplicateRegistrationError);
    assert.equal(error.message, 'duplicate registration: commands/ping');
    return true;
  });
});

test('Command extension point supports requiresDocument=false and DirectoryReader injection', async () => {
  const assembly = new DefaultAssembly({
    directoryReader: {
      async readEntries() {
        return [
          { name: 'b.txt', kind: 'file' },
          { name: 'a-dir', kind: 'directory' },
        ];
      },
    },
    cwd: () => '/virtual/work',
  });
  const listCmd: Command = {
    name: 'vdir',
    syntax: 'vdir',
    requiresDocument: false,
    async execute(_args, ctx) {
      const entries = await ctx.directoryReader!.readEntries(ctx.cwd());
      return entries.map(item => `${item.kind}:${item.name}`).join(',');
    },
  };
  assembly.registries.commands.register(listCmd);
  assert.equal(await assembly.dispatcher.dispatch('vdir'), 'file:b.txt,directory:a-dir');
  assert.match((await assembly.dispatcher.dispatch('help'))!, /vdir/);
});

test('AttributeHandler executes as single atomic undo unit and rolls back completely on throw without default fallback', async () => {
  const registries = new KernelRegistries();
  const assembly = new DefaultAssembly();
  const store = new MemoryDocumentStore(assembly.registries.shapes);
  const editor = new Editor(store, assembly.registries);
  const cli = new CommandDispatcher(editor, assembly.registries.commands);

  const multiChildHandler: AttributeHandler = {
    name: 'multi-fill',
    handles(shapeId, attr, ctx) {
      return ctx.document.find(shapeId).isContainer && attr === 'theme';
    },
    apply(_shapeId, _attr, value, ctx) {
      for (const child of ctx.shape.children) child.set('fill', value);
      return `${ctx.shape.tag}#${ctx.shape.id} themed=${value}`;
    },
  };
  const failingHandler: AttributeHandler = {
    name: 'failing-fill',
    handles(_shapeId, attr) {
      return attr === 'fill';
    },
    apply(_shapeId, _attr, value, ctx) {
      ctx.shape.set('stroke', value);
      throw new Error('simulated mid-apply failure');
    },
  };
  assembly.registries.attributeHandlers.register(multiChildHandler);

  await cli.dispatch('init');
  await cli.dispatch('create g g1');
  await cli.dispatch('create rect r1 0 0 10 10 red in g1');
  await cli.dispatch('create rect r2 10 10 10 10 blue in g1');

  assert.equal(await cli.dispatch('set g1 theme green'), 'g#g1 themed=green');
  assert.match((await cli.dispatch('show r1'))!, /fill=green/);
  assert.match((await cli.dispatch('show r2'))!, /fill=green/);

  await cli.dispatch('undo');
  assert.match((await cli.dispatch('show r1'))!, /fill=red/);
  assert.match((await cli.dispatch('show r2'))!, /fill=blue/);

  await cli.dispatch('redo');
  assert.match((await cli.dispatch('show r1'))!, /fill=green/);
  assert.match((await cli.dispatch('show r2'))!, /fill=green/);

  // Now register a handler that partially mutates and throws: must roll back doc AND preserve undo/redo history, and NOT fall back to default fill!
  assembly.registries.attributeHandlers.register(failingHandler);
  const treeBeforeFail = await cli.dispatch('tree');
  assert.equal(await cli.dispatch('set r1 fill yellow'), 'error: simulated mid-apply failure');
  assert.equal(await cli.dispatch('tree'), treeBeforeFail);
  assert.doesNotMatch((await cli.dispatch('show r1'))!, /stroke=yellow/);
  assert.match((await cli.dispatch('show r1'))!, /fill=green/);

  // Undo still undoes the previous valid `set g1 theme green`!
  await cli.dispatch('undo');
  assert.match((await cli.dispatch('show r1'))!, /fill=red/);
  assert.ok(registries.attributeHandlers.list().length === 0);
});

test('AttributeHandlerRegistry resolves conflicts deterministically by priority and rejects equal-priority ties', () => {
  const registries = new KernelRegistries('priority');
  const h1: AttributeHandler = { name: 'h1', priority: 1, handles: () => true, apply: () => undefined };
  const h2: AttributeHandler = { name: 'h2', priority: 5, handles: () => true, apply: () => undefined };
  const h3: AttributeHandler = { name: 'h3', priority: 5, handles: () => true, apply: () => undefined };
  registries.attributeHandlers.register(h1);
  registries.attributeHandlers.register(h2);

  const assembly = new DefaultAssembly();
  const doc = new MemoryDocumentStore(assembly.registries.shapes);
  const editor = new Editor(doc, assembly.registries);
  editor.init();
  editor.create('g', 'g1', []);
  const shape = editor.getDocument().find('g1');

  assert.deepEqual(
    registries.attributeHandlers.resolve('g1', 'fill', { document: editor.getDocument(), shape }).map(h => h.name),
    ['h2'],
  );

  registries.attributeHandlers.register(h3);
  assert.throws(
    () => registries.attributeHandlers.resolve('g1', 'fill', { document: editor.getDocument(), shape }),
    /ambiguous attribute handler conflict/,
  );
});

test('TreeDecorator receives document lifecycle events and appends labels without altering baseline when absent', async () => {
  const assembly = new DefaultAssembly();
  const store = new MemoryDocumentStore(assembly.registries.shapes);
  const editor = new Editor(store, assembly.registries);

  editor.init(200, 100);
  editor.create('g', 'g1', []);
  const baselineTree = editor.tree();
  assert.equal(baselineTree, 'svg (200x100)\n└── g#g1');

  const events: DocumentEvent['type'][] = [];
  const starDecorator: TreeDecorator = {
    name: 'test-star',
    decorateRoot: () => '*',
    decorateShape: shape => (shape.id === 'g1' ? '[dirty]' : undefined),
    onDocumentEvent: event => { events.push(event.type); },
  };
  const tagDecorator: TreeDecorator = {
    name: 'test-tag',
    decorateShape: shape => (shape.id === 'g1' ? '(custom)' : undefined),
  };
  assembly.registries.treeDecorators.register(starDecorator);
  assembly.registries.treeDecorators.register(tagDecorator);

  assert.equal(editor.tree(), 'svg (200x100) *\n└── g#g1 [dirty] (custom)');
  editor.move('g1', 5, 5);
  await editor.save('out.svg');
  assert.deepEqual(events, ['edit', 'save']);
});

test('ShapeProvider supports composite shapes, custom deserialization, ungroup rejection, and child protection', () => {
  const assembly = new DefaultAssembly();
  const provider: ShapeProvider = {
    name: 'stub-composite',
    tag: 'g',
    dataKind: 'stub-composite',
    createEmpty: id => new StubComposite(id),
    create(id) {
      const box = new StubComposite(id);
      box.insert(assembly.registries.shapes.create('rect', `${id}-core`, ['0', '0', '10', '10']));
      return box;
    },
    deserialize(ctx) {
      const hasCore = ctx.children.some(child => child.id === `${ctx.id}-core`);
      if (!hasCore) {
        ctx.warnings.push(`warning: downgraded malformed composite ${ctx.id}`);
        return ctx.createFallbackGroup();
      }
      const box = new StubComposite(ctx.id);
      for (const child of ctx.children) box.insert(child);
      return box;
    },
  };
  assembly.registries.shapes.register(provider);

  const store = new MemoryDocumentStore(assembly.registries.shapes);
  const editor = new Editor(store, assembly.registries);
  editor.init();
  editor.create('stub-composite', 'c1', []);
  assert.throws(() => editor.ungroup('c1'), /cannot ungroup composite shape: c1/);
  assert.throws(() => editor.delete('c1-core'), /cannot remove required child: c1-core/);

  const codec = new SvgCodec(assembly.registries.shapes);
  const xml = codec.encode(editor.getDocument());
  assert.match(xml, /data-kind="stub-composite"/);

  const decoded = codec.decode(xml);
  assert.equal(decoded.document.find('c1').kind, 'stub-composite');

  const malformed = codec.decode('<svg><g id="bad" data-kind="stub-composite"></g></svg>');
  assert.equal(malformed.document.find('bad').kind, 'g');
  assert.equal(malformed.warnings.length, 1);
});

test('FsDirectoryAdapter lists real directory entries including hidden files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'svg-fs-adapter-'));
  try {
    await mkdir(join(dir, 'sub'));
    await writeFile(join(dir, 'a.svg'), '<svg/>');
    await writeFile(join(dir, '.hidden'), 'x');
    const entries = await new FsDirectoryAdapter().readEntries(dir);
    const map = new Map(entries.map(item => [item.name, item.kind]));
    assert.equal(map.get('sub'), 'directory');
    assert.equal(map.get('a.svg'), 'file');
    assert.equal(map.get('.hidden'), 'file');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
