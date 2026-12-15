import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

type Layer = 'kernel' | 'assembly' | 'plugins';
type FileMetric = { path: string; layer: Layer; responsibility: string; loc: number; complexity: number };

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

function layer(path: string): Layer | undefined {
  if (path.startsWith('src/kernel/')) return 'kernel';
  if (path.startsWith('src/domain/') || path.startsWith('src/application/') ||
      path.startsWith('src/infrastructure/') || path.startsWith('src/cli/')) return 'kernel';
  if (path.startsWith('src/assembly/') || path === 'src/main.ts') return 'assembly';
  if (path.startsWith('plugins/')) return 'plugins';
  return undefined;
}

function responsibility(path: string): string {
  if (layer(path) === 'kernel') return 'Domain, application, ports and extension contracts';
  if (path.startsWith('src/assembly/') || path === 'src/main.ts') return 'Composition and startup';
  return `Plugin ${path.split('/')[1]}`;
}

function complexity(source: string, path: string): number {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  let count = 0;
  function visit(node: ts.Node): void {
    if (ts.isFunctionLike(node) && node.body) count++;
    if (ts.isIfStatement(node) || ts.isForStatement(node) || ts.isForInStatement(node) ||
        ts.isForOfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node) ||
        ts.isConditionalExpression(node) || ts.isCatchClause(node) || ts.isCaseClause(node)) count++;
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) count++;
    ts.forEachChild(node, visit);
  }
  visit(file);
  return count;
}

function inventory(ref: string): FileMetric[] {
  const paths = git('ls-tree', '-r', '--name-only', ref).trim().split(/\r?\n/u);
  return paths.flatMap(path => {
    const group = layer(path);
    if (!group || !/\.[cm]?[jt]sx?$/u.test(path) || path.includes('/test/') || path.includes('/tests/') ||
        path.includes('/dist/') || path.includes('/node_modules/')) return [];
    const content = git('show', `${ref}:${path}`);
    return [{ path, layer: group, responsibility: responsibility(path),
      loc: content.split(/\r?\n/u).filter(line => line.trim() !== '').length,
      complexity: complexity(content, path) }];
  });
}

const baseRef = 'final';
const targetRef = process.argv[2] ?? (git('tag', '-l', 'p2').trim() ? 'p2' : 'HEAD');
const base = inventory(baseRef);
const target = inventory(targetRef);
const old = new Map(base.map(file => [file.path, file]));
const current = new Map(target.map(file => [file.path, file]));
const paths = [...new Set([...old.keys(), ...current.keys()])].sort();
const deltas = paths.map(path => ({ path, before: old.get(path)?.complexity ?? 0,
  after: current.get(path)?.complexity ?? 0,
  delta: (current.get(path)?.complexity ?? 0) - (old.get(path)?.complexity ?? 0) }));
const layers = (['kernel', 'assembly', 'plugins'] as const).map(name => ({ name,
  finalLoc: base.filter(file => file.layer === name).reduce((sum, file) => sum + file.loc, 0),
  targetLoc: target.filter(file => file.layer === name).reduce((sum, file) => sum + file.loc, 0) }));
const report = { definitions: { loc: 'Nonblank physical lines in tracked source files',
  complexity: 'One per function-like body plus each branch, loop, catch, case and &&, ||, ?? expression' },
  baseRef, targetRef, base, target, layers, deltas,
  totalComplexityDelta: deltas.reduce((sum, file) => sum + file.delta, 0) };
mkdirSync('docs/metrics', { recursive: true });
writeFileSync('docs/metrics/report.json', `${JSON.stringify(report, null, 2)}\n`);
const markdown = [
  `# Metrics: ${baseRef} → ${targetRef}`, '',
  report.definitions.loc + '. ' + report.definitions.complexity + '.', '',
  '## LOC by layer', '', '| Layer | final | target |', '|---|---:|---:|',
  ...layers.map(item => `| ${item.name} | ${item.finalLoc} | ${item.targetLoc} |`), '',
  '## Target file inventory and responsibility', '', '| File | Layer | Responsibility | LOC | Complexity |', '|---|---|---|---:|---:|',
  ...target.map(file => `| ${file.path} | ${file.layer} | ${file.responsibility} | ${file.loc} | ${file.complexity} |`), '',
  '## Final file inventory and responsibility', '', '| File | Layer | Responsibility | LOC | Complexity |', '|---|---|---|---:|---:|',
  ...base.map(file => `| ${file.path} | ${file.layer} | ${file.responsibility} | ${file.loc} | ${file.complexity} |`), '',
  '## Complexity delta by file', '', '| File | final | target | Δ |', '|---|---:|---:|---:|',
  ...deltas.map(file => `| ${file.path} | ${file.before} | ${file.after} | ${file.delta} |`),
  `| **Total** | | | **${report.totalComplexityDelta}** |`, '',
];
writeFileSync('docs/metrics/report.md', markdown.join('\n'));
