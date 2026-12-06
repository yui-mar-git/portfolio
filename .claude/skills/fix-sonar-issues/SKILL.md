---
name: fix-sonar-issues
description: SonarQube Cloud（プロジェクト yui-mar-git_portfolio）の指摘を取得して直す手順。SonarQube / SonarCloud の指摘、品質ゲートの不合格、コードスメル、重複率、PR の SonarCloud Code Analysis チェックの失敗に対応するときに使う。
---

# SonarQube Cloud の指摘を直す

サイト全体の規約は AGENTS.md に従う。SonarQube Cloud は Automatic Analysis で動いており、push と PR のたびに自動で解析される。公開プロジェクトなので、以下の API はトークンなしで読める。

## 1. 現状を取得する

```bash
P=yui-mar-git_portfolio
# 品質ゲート（PR なら &pullRequest=<番号> を付ける）
curl -s "https://sonarcloud.io/api/qualitygates/project_status?projectKey=$P"
# 全体の指標
curl -s "https://sonarcloud.io/api/measures/component?component=$P&metricKeys=bugs,vulnerabilities,code_smells,duplicated_lines_density,ncloc"
# 未解決の指摘（types は BUG,VULNERABILITY,CODE_SMELL）
curl -s "https://sonarcloud.io/api/issues/search?componentKeys=$P&resolved=false&ps=100"
# 重複が多いファイルと、重複しているブロックの位置
curl -s "https://sonarcloud.io/api/measures/component_tree?component=$P&metricKeys=duplicated_lines&qualifiers=FIL&s=metric&metricSort=duplicated_lines&asc=false&ps=15&metricSortFilter=withMeasuresOnly"
curl -s "https://sonarcloud.io/api/duplications/show?key=$P:<ファイルパス>"
# 最新の解析対象コミット（push 後に解析が終わったかの確認）
curl -s "https://sonarcloud.io/api/project_analyses/search?project=$P&ps=1"
```

Windows で日本語を含む JSON を Python で表示するときは `PYTHONIOENCODING=utf-8` を付ける。

## 2. 直す前に分類して提示する

指摘を次の3つに分け、ユーザーに方針を見せてから直す。

1. **機械的に直せるもの**：`parseInt` → `Number.parseInt` など。動作が変わらないことを確認して直す
2. **呼び出し元のないコードの中にあるもの**：直さずに消す。消す前に `grep` で呼び出し元が本当にないことを確かめる
3. **設計判断が要るもの**：ゲーム間の重複など。共通化の範囲と回帰確認の方法を提案し、承認を得る

データの並び（実績の定義、会話データなど）による重複は処理の重複ではないので、無理にまとめない。

## 3. 直すときの決まり

- SonarQube の画面で「Won't fix」「False positive」にして消すのは、理由をユーザーに示して承認を得た場合だけ
- 正規表現のバックトラック指摘は、`split` / `replaceAll` / 文字列メソッドで置き換えられないか先に考える。置き換えるときは入力データの形を確認し、結果が同じになることを確かめる
- ゲームのコードを変えたら、`regression-check` スキルで本番と比べる

## 4. PR の品質ゲートで気をつけること

- 品質ゲートは「新しく書いたコード」で判定される。**重複しているブロックの中の行を書き換えるだけで、その行は「新しい重複コード」と数えられる**。重複率で不合格になったら、重複そのものを解消する変更を同じ PR に入れるか、先にマージする
- 解析には push から1〜2分かかる。`gh pr checks <番号>` の `SonarCloud Code Analysis` が pending の間は待つ
- 確認：`npm run lint` エラーゼロ、`npm run build` 成功、品質ゲート合格
