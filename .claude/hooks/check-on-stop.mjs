// Claude Code の Stop フック。
// Claude が作業を終える前に lint と型チェック（astro check）を実行し、失敗したら終了コード 2 で Claude に返して修正を続けさせる。
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const CODE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.astro', '.css']);
// CSS だけの変更では型は変わらないため、型チェックは省く
const TYPE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.astro']);
const MAX_OUTPUT_LINES = 80;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

const input = JSON.parse(raw || '{}');
// 修正を促したあとの再停止では実行しない（無限ループ防止）
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' });

const status = git('status', '--porcelain', '-z', '--untracked-files=all');
if (status.status !== 0) process.exit(0);

// -z 形式：各エントリは「XY パス」、名前変更（R/C）は直後に元のパスが続く
const entries = status.stdout.split('\0');
const changed = [];
for (let i = 0; i < entries.length; i++) {
  const entry = entries[i];
  if (!entry) continue;
  if (/^[RC]/.test(entry)) i++;
  const file = entry.slice(3);
  if (CODE_EXTS.has(path.extname(file).toLowerCase())) changed.push(file);
}
// 質問に答えただけなど、コードの変更がなければ実行しない
if (changed.length === 0) process.exit(0);

// 前回チェックしたときと変更内容が同じなら実行しない（承認待ちの返答などで毎回チェックしないため）
const hash = createHash('sha256');
for (const file of changed.sort()) {
  hash.update(file);
  const full = path.join(root, file);
  hash.update(fs.existsSync(full) ? fs.readFileSync(full) : '<deleted>');
}
const fingerprint = hash.digest('hex');
const cacheFile = path.resolve(
  root,
  git('rev-parse', '--git-path', 'claude-stop-check').stdout.trim(),
);
if (fs.existsSync(cacheFile) && fs.readFileSync(cacheFile, 'utf8') === fingerprint) process.exit(0);

const run = (bin, args) =>
  spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  });

const checks = [
  ['ESLint', 'node_modules/eslint/bin/eslint.js', ['.']],
  ['Stylelint', 'node_modules/stylelint/bin/stylelint.mjs', ['**/*.{css,astro}']],
];
if (changed.some((file) => TYPE_EXTS.has(path.extname(file).toLowerCase()))) {
  checks.push(['astro check', 'node_modules/astro/bin/astro.mjs', ['check']]);
}

const failures = [];
for (const [name, bin, args] of checks) {
  const result = run(bin, args);
  // astro check は NO_COLOR を指定しても色付きで出力するため、制御文字を取り除く
  const output = stripVTControlCharacters(result.stdout + result.stderr).trim();
  if (result.status !== 0) failures.push(`${name}:\n${output}`);
}

// 結果にかかわらず記録する。失敗はこの時点で Claude に伝わるため、同じ内容で繰り返し止めない
fs.writeFileSync(cacheFile, fingerprint);

if (failures.length > 0) {
  const lines = failures.join('\n\n').split('\n');
  const output =
    lines.length > MAX_OUTPUT_LINES ? ['（前略）', ...lines.slice(-MAX_OUTPUT_LINES)] : lines;
  process.stderr.write(
    `AGENTS.md 2.3 に従い、ルールを無効化せずに修正してください。lint または型チェックでエラーが出ています。\n\n${output.join('\n')}\n`,
  );
  process.exit(2);
}
