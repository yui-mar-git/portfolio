// Claude Code の PostToolUse フック。
// Claude が編集したファイルだけを ESLint / Stylelint にかけ、エラーがあれば終了コード 2 で Claude に返す。
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ESLINT_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.astro']);
const STYLELINT_EXTS = new Set(['.css', '.astro']);

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

const input = JSON.parse(raw || '{}');
const filePath = input.tool_input?.file_path ?? input.tool_response?.filePath;
if (!filePath) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const relative = path.relative(root, path.resolve(root, filePath));
if (relative.startsWith('..') || path.isAbsolute(relative)) process.exit(0);

const ext = path.extname(relative).toLowerCase();
const linters = [];
if (ESLINT_EXTS.has(ext)) {
  linters.push(['ESLint', 'node_modules/eslint/bin/eslint.js', ['--no-warn-ignored', relative]]);
}
if (STYLELINT_EXTS.has(ext)) {
  linters.push([
    'Stylelint',
    'node_modules/stylelint/bin/stylelint.mjs',
    ['--allow-empty-input', relative],
  ]);
}

const failures = [];
for (const [name, bin, args] of linters) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  if (result.status !== 0) {
    failures.push(`${name}:\n${(result.stdout + result.stderr).trim()}`);
  }
}

if (failures.length > 0) {
  process.stderr.write(
    `${relative} に lint エラーがあります。AGENTS.md 2.3 に従い、ルールを無効化せずに修正してください。\n\n${failures.join('\n\n')}\n`,
  );
  process.exit(2);
}
