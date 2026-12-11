import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';

async function collectTsFiles(root: string): Promise<string[]> {
  const files: string[] = [];
  const pending = [root];
  while (pending.length) {
    const directory = pending.pop()!;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.name.endsWith('.ts')) files.push(path);
    }
  }
  return files;
}

test('three-layer microkernel dependencies, single-class-per-file, and zero switch statements', async () => {
  const repoRoot = resolve('.');
  const source = resolve('src');
  const pluginsRoot = resolve('plugins');

  const srcFiles = await collectTsFiles(source);
  const kernelLayerAllowed: Record<string, readonly string[]> = {
    domain: ['domain'],
    ports: ['ports', 'domain'],
    'extension-points': ['extension-points', 'domain', 'ports'],
    registries: ['registries', 'extension-points', 'domain'],
    application: ['application', 'domain', 'ports', 'extension-points', 'registries'],
    infrastructure: ['infrastructure', 'application', 'domain', 'ports', 'extension-points', 'registries'],
    cli: ['cli', 'application', 'ports', 'extension-points', 'registries'],
  };

  for (const file of srcFiles) {
    const content = await readFile(file, 'utf8');
    const local = relative(source, file);
    const parts = local.split(sep);
    const topLayer = parts[0]!;

    for (const match of content.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const target = match[1]!;
      if (target.startsWith('.')) {
        const resolved = resolve(dirname(file), target);
        const relToRepo = relative(repoRoot, resolved);
        if (topLayer === 'kernel') {
          assert.ok(relToRepo.startsWith(`src${sep}kernel${sep}`), `kernel must not depend on assembly or plugins: ${local} -> ${target}`);
          const subLayer = parts[1]!;
          const targetSubLayer = relative(resolve('src/kernel'), resolved).split(sep)[0]!;
          if (kernelLayerAllowed[subLayer]) {
            assert.ok(kernelLayerAllowed[subLayer]!.includes(targetSubLayer), `${local} -> ${target}`);
          }
        }
      } else if (topLayer === 'kernel' && ['domain', 'ports', 'extension-points', 'registries', 'application'].includes(parts[1]!)) {
        assert.fail(`inner kernel layer imports external dependency: ${local} -> ${target}`);
      }
    }

    const classes = [...content.matchAll(/(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/g)].map(match => match[1]);
    assert.ok(classes.length <= 1, `multiple classes in ${local}`);
    if (classes.length) assert.equal(file.split(sep).pop(), `${classes[0]}.ts`);
    assert.doesNotMatch(content, /\bswitch\s*\(/, `unexpected switch in ${local}`);
  }

  const pluginFiles = await collectTsFiles(pluginsRoot);
  const allowedKernelPublic = new Set(['domain', 'ports', 'extension-points', 'application']);
  for (const file of pluginFiles) {
    const content = await readFile(file, 'utf8');
    const local = relative(repoRoot, file);
    for (const match of content.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const target = match[1]!;
      if (!target.startsWith('.')) continue;
      const resolved = resolve(dirname(file), target);
      const relToRepo = relative(repoRoot, resolved);
      assert.ok(!relToRepo.startsWith(`src${sep}assembly`), `plugin must not import assembly: ${local} -> ${target}`);
      if (relToRepo.startsWith(`src${sep}kernel${sep}`)) {
        const kernelSubLayer = relative(resolve('src/kernel'), resolved).split(sep)[0]!;
        assert.ok(allowedKernelPublic.has(kernelSubLayer), `plugin must only import public kernel layers: ${local} -> ${target}`);
      }
    }
    const classes = [...content.matchAll(/(?:export\s+)?(?:abstract\s+)?class\s+(\w+)/g)].map(match => match[1]);
    assert.ok(classes.length <= 1, `multiple classes in ${local}`);
    if (classes.length) assert.equal(file.split(sep).pop(), `${classes[0]}.ts`);
    assert.doesNotMatch(content, /\bswitch\s*\(/, `unexpected switch in ${local}`);
  }
});
