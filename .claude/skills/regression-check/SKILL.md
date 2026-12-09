---
name: regression-check
description: ゲームページの動作が変更前後で変わっていないかを、本番（変更前）とローカル（変更後）で比べて確かめる手順。src/scripts/ 配下や src/scripts/common/ の共通モジュール、ゲーム UI のコンポーネント、GameLayout.astro、global.css を変えたあと、PR を作る前に使う。
---

# ゲームページの回帰確認

ボタン操作のあとの画面状態（表示・非表示、`active` クラス、選択中のタブ、実績カードの数）とコンソールエラーを、本番とローカルで比べる。見た目のピクセル比較ではない。

## 手順

1. ローカルの開発サーバーをバックグラウンドで起動する：`npx astro dev --port 4399`
2. プロジェクトの外の作業用フォルダに puppeteer-core を入れ、スクリプトをコピーする（プロジェクトの依存には加えない）

   ```bash
   cd <作業用フォルダ> && npm init -y && npm i puppeteer-core@23
   cp <リポジトリ>/.claude/skills/regression-check/scripts/compare-ui.mjs .
   ```

3. 比べる

   ```bash
   node compare-ui.mjs https://portfolio.yui-mar.workers.dev http://localhost:4399            # 全ゲーム
   node compare-ui.mjs https://portfolio.yui-mar.workers.dev http://localhost:4399 roguelike  # 指定したゲームだけ
   node compare-ui.mjs https://portfolio.yui-mar.workers.dev http://localhost:4399 --reset    # データ削除も比べる
   ```

   終了コード 0 = 全ゲーム一致、1 = 差分あり。Chrome の場所が違う場合は `CHROME_PATH` を設定する。

4. 終わったら開発サーバーを止める

## 結果の読み方

- 差分が出たら、意図した変更か、壊れたのかを判断してユーザーに報告する。意図した変更（ボタンを増やした等）なら、その旨を PR に書く
- 本番は main の状態。main にまだ入っていない別の PR の変更も差分として出るので、差分の原因を切り分けてから判断する
- このスクリプトが確かめるのは、ボタンとモーダルの状態だけ。ゲームを遊ぶ動作（プレイ中のリタイア、スコア、Phaser の描画）は確かめられない。PR には「実際に遊ぶ確認は未実施」と書き、ユーザーに手での確認を頼む
- 新しい共通ボタンを追加したら、スクリプトの `STEPS` にも ID を足す
