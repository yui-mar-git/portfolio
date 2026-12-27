# 開発フローと品質管理

このリポジトリでの開発の流れと、品質を保つための仕組みをまとめています。

## 開発の流れ

1. `main` から作業ブランチを作る（例: `feat/...`, `fix/...`, `chore/...`）
2. 変更後、ローカルで `npm run lint` と `npm run knip` を実行し、指摘をゼロにする
3. プルリクエストを作成する
4. CI（GitHub Actions）と SonarQube Cloud の結果を確認する
5. 問題がなければ `main` にマージする（Squash merge）
6. `main` へのマージで Cloudflare Workers が自動でビルド・デプロイする（毎日 0 時にも再ビルドし、トップページのダッシュボードを更新する）

## 自動チェック

| チェック                  | タイミング             | 内容                                                                   |
| ------------------------- | ---------------------- | ---------------------------------------------------------------------- |
| CI（GitHub Actions）      | プルリクエスト・`main` | ESLint / Stylelint・knip・ビルド・html-validate が通ることを確認       |
| SonarQube Cloud           | プルリクエスト・`main` | バグ、コードスメル、重複、脆弱性を解析し、品質ゲートで判定             |
| CodeQL                    | プルリクエスト・`main` | JavaScript / TypeScript と GitHub Actions のワークフローの脆弱性を解析 |
| Dependabot                | 随時                   | 依存パッケージの脆弱性を通知し、修正のプルリクエストを作成             |
| Secret scanning（GitHub） | push 時                | API キーなどの誤ったコミットを検出し、push をブロック                  |

## Lint・フォーマットの設定

| ツール        | 設定ファイル           | 対象                                                      |
| ------------- | ---------------------- | --------------------------------------------------------- |
| ESLint        | `eslint.config.js`     | TypeScript / JavaScript / Astro                           |
| Stylelint     | `stylelint.config.cjs` | CSS / Astro の `<style>`                                  |
| Prettier      | `.prettierrc`          | 全ファイルの書式                                          |
| knip          | `knip.jsonc`           | 未使用のファイル・export・依存パッケージ                  |
| html-validate | `.htmlvalidate.json`   | ビルド後のページの見出しの順番・alt の付け忘れ・id の重複 |

ルールの無効化コメントや設定の緩和は、理由をコメントで残したうえで、必要最小限にとどめています。

## ページの FV の決まり

トップページと、その直下のページは、`src/components/FirstView.astro` で同じ形の FV を表示します。
図案は `src/data/firstViewIcons.ts` にまとめ、デザインは Figma で管理しています。

- 1ページで言うことは1つにします。一文と図案は同じ内容にし、事実だけを書きます。
- 主役はページの名前です。一文は小さく薄くします。
- 線は、画面の左端から右端まで1本だけ通します。
- 図案は丸・四角・線だけで描き、名前を必ず添えます。数は、スマホで3つずつ並ぶように3つか6つにします。
- 紫の塗りは、流れの終わりの1つだけに使います。
- 図案と同じ内容のページや見出しがあるときだけ、図案を押せるようにします。名前に下線が付き、押せない図案と見分けられます。このとき、紫の塗りは使いません。
- グラデーション、影、角丸、意味のない飾り、実在のロゴは使いません。

## AI を使った開発のしかた

AI に書かせたコードが冗長にならないよう、ルールと機械的なチェックで品質を保っています。
AI の出力は、上記の自動チェックを通過し、内容を確認してからマージします。

| 仕組み                   | 置き場所                                                                          | 意図                                                                                                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AGENTS.md                | [`AGENTS.md`](../AGENTS.md)                                                       | すべての AI ツールに共通のコーディング規約。過剰な実装や冗長なコードを防ぐ                                                                                                                                         |
| CLAUDE.md                | [`CLAUDE.md`](../CLAUDE.md)                                                       | Claude Code に AGENTS.md を読み込ませる                                                                                                                                                                            |
| add-game-page スキル     | [`.claude/skills/add-game-page/`](../.claude/skills/add-game-page/SKILL.md)       | ゲームページの追加・修正と、クレジット表記の規則。該当する作業のときだけ読み込まれる                                                                                                                               |
| lint フック              | [`.claude/settings.json`](../.claude/settings.json)                               | Claude がファイルを編集した直後に、そのファイルだけ ESLint / Stylelint を実行し、エラーを Claude に返す                                                                                                            |
| 停止前チェックフック     | [`.claude/hooks/check-on-stop.mjs`](../.claude/hooks/check-on-stop.mjs)           | Claude が作業を終える前に、プロジェクト全体の ESLint / Stylelint と型チェック（`astro check`）を実行し、エラーがあれば修正を続けさせる。コードを変更していないときや、前回のチェックから変更がないときは実行しない |
| 危険な操作のガードフック | [`.claude/hooks/guard-commands.mjs`](../.claude/hooks/guard-commands.mjs)         | `git stash`、強制 push、`--no-verify`、`main` での直接コミット・push、`dist/`・`.astro/` の編集を、実行前に止めて理由と代わりの方法を Claude に返す                                                                |
| fix-sonar-issues スキル  | [`.claude/skills/fix-sonar-issues/`](../.claude/skills/fix-sonar-issues/SKILL.md) | SonarQube Cloud の指摘の取得・分類・修正と、品質ゲートで気をつける点                                                                                                                                               |
| regression-check スキル  | [`.claude/skills/regression-check/`](../.claude/skills/regression-check/SKILL.md) | ゲームページのボタン操作の結果を本番とローカルで比べ、動作が変わっていないか確かめる                                                                                                                               |
| ESLint / Stylelint       | `npm run lint`                                                                    | AI が作業したあとに実行し、エラーをゼロにする。CI でも同じチェックを実行する                                                                                                                                       |
| knip                     | `npm run knip`                                                                    | AI が残しがちな未使用のファイル・export・依存パッケージを検出する。CI でも実行する                                                                                                                                 |
| SonarQube Cloud          | 自動解析                                                                          | バグ、脆弱性、コードの重複を継続的に監視する                                                                                                                                                                       |
