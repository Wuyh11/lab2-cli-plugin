import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function collectTests(directory) {
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...collectTests(fullPath));
    else if (entry.name.endsWith('.test.ts')) result.push(fullPath);
  }
  return result.sort();
}

const targets = process.argv.slice(2);
const files = targets.length > 0 ? targets : collectTests('tests');
const run = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...files], { stdio: 'inherit' });
process.exit(run.status ?? 1);
