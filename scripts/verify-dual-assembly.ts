import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const temporary = mkdtempSync(join(tmpdir(), 'svg-dual-assembly-'));
try {
  const source = process.argv[2]
    ? readFileSync(resolve(process.argv[2]), 'utf8')
    : readFileSync(join(root, 'examples', 'flowchart.commands'), 'utf8');
  const input = process.argv[2]
    ? source
    : source.replace('save examples/flowchart.svg', `save "${join(temporary, 'flowchart.svg')}"`);
  const launch = (args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', join(root, 'src', 'main.ts'), ...args], {
    cwd: root,
    input: Buffer.from(input),
  });
  const wayA = launch([]);
  const wayB = launch(['--config', join(root, 'plugins.config.json')]);
  if (wayA.error || wayB.error || wayA.status !== 0 || wayB.status !== 0) {
    throw new Error(`CLI failed: A=${wayA.error?.message ?? wayA.status}, B=${wayB.error?.message ?? wayB.status}`);
  }
  if (!wayA.stdout.equals(wayB.stdout) || !wayA.stderr.equals(wayB.stderr)) {
    throw new Error('Way A and Way B output differs');
  }
  if (!process.argv[2] && (wayA.stdout.includes(Buffer.from('error:')) || !wayA.stdout.includes(Buffer.from('saved')))) {
    throw new Error('default flowchart session did not complete successfully');
  }
  process.stdout.write(`Way A and Way B output identical (${wayA.stdout.length} bytes)\n`);
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
