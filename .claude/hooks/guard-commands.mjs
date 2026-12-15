// Claude Code の PreToolUse フック。
// AGENTS.md で禁止している操作（git stash、強制 push、フックの省略、main への直接コミット、ビルド結果の編集）を、
// 実行前に終了コード 2 で止めて理由を Claude に返す。
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

const input = JSON.parse(raw || '{}');
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();

const block = (rule, instead) => {
  process.stderr.write(
    `AGENTS.md の${rule}に従い、この操作は止めました。代わりに${instead}してください。\n`,
  );
  process.exit(2);
};

if (['Write', 'Edit', 'MultiEdit'].includes(input.tool_name)) {
  const filePath = input.tool_input?.file_path;
  if (!filePath) process.exit(0);
  const relative = path.relative(root, path.resolve(root, filePath));
  const top = relative.split(/[\\/]/)[0];
  if (top === 'dist' || top === '.astro') {
    block('1.2（ビルド結果は編集しない）', '`src/` や `public/` の元のファイルを編集');
  }
  process.exit(0);
}

const command = input.tool_input?.command;
if (!['Bash', 'PowerShell'].includes(input.tool_name) || typeof command !== 'string')
  process.exit(0);

// コミットメッセージなどの文字列の中身で誤検知しないよう、ヒアドキュメントは取り除き、
// 引用符で囲まれた文字列は1つの記号に置き換える（cd "パス" のようにパスとして使うときは元に戻す）
const quoted = [];
const stripped = command
  .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|$)/g, ' ')
  .replace(/@'[\s\S]*?\n'@|@"[\s\S]*?\n"@/g, ' ')
  .replace(/'([^']*)'|"((?:\\.|[^"\\])*)"/g, (_, single, double) => {
    quoted.push(single ?? double);
    return ` ${quoted.length - 1} `;
  });
const unquote = (word) => word.replace(/^(\d+)$/, (_, index) => quoted[index]);

let cwd = input.cwd ?? root;
// Git Bash の /c/... と ~ を、Node が解決できるパスに直す
const resolveDir = (base, dir) =>
  path.resolve(
    base,
    unquote(dir)
      .replace(/^~(?=\/|$)/, os.homedir())
      .replace(/^\/([a-zA-Z])(?=\/|$)/, (_, drive) => `${drive}:`),
  );
const currentBranch = (dir) =>
  spawnSync('git', ['-C', dir, 'branch', '--show-current'], { encoding: 'utf8' }).stdout?.trim();

for (const segment of stripped.split(/&&|\|\||[;|\n]/)) {
  const words = segment.trim().split(/\s+/).filter(Boolean);
  // 同じコマンド内の cd を追い、main ブランチの判定に使う
  if ((words[0] === 'cd' || words[0] === 'Set-Location') && words[1]) {
    cwd = resolveDir(cwd, words[1]);
    continue;
  }
  if (words[0] !== 'git' && words[0] !== 'git.exe') continue;

  // git -C <dir> や git -c key=value などのグローバルオプションを読み飛ばしてサブコマンドを探す
  let dir = cwd;
  let i = 1;
  while (i < words.length && words[i].startsWith('-')) {
    if (words[i] === '-C') dir = resolveDir(cwd, words[i + 1] ?? '.');
    i += ['-C', '-c', '--git-dir', '--work-tree'].includes(words[i]) ? 2 : 1;
  }
  const sub = words[i];
  const args = words.slice(i + 1);

  // 一覧や中身の表示だけなら変更は起きないため止めない
  if (sub === 'stash' && !['list', 'show'].includes(args[0])) {
    block('2.5（git stash を使わない）', '変更は WIP コミットにするか、別ブランチに切って退避');
  }
  if (
    sub === 'push' &&
    args.some((a) => /^--force(-with-lease|-if-includes)?(=|$)/.test(a) || /^-[a-zA-Z]*f/.test(a))
  ) {
    block('2.5（強制 push をしない）', '履歴を書き換えずに新しいコミットを追加して push');
  }
  if (
    args.includes('--no-verify') ||
    (sub === 'commit' && args.some((a) => /^-[a-zA-Z]*n/.test(a)))
  ) {
    block('2.5（フックを省略しない）', 'フックが指摘した問題を修正してからコミット・push');
  }
  if ((sub === 'commit' || sub === 'push') && currentBranch(dir) === 'main') {
    block(
      '2.5（main に直接コミット・push しない）',
      '作業ブランチを作ってコミットし、プルリクエストを作成',
    );
  }
}
