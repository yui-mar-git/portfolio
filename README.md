# My Portfolio

Astro と Cloudflare Pages で構築したポートフォリオサイトです。
自己紹介・スキルセットの紹介に加え、自作のブラウザゲーム5本（ローグライク、タワーディフェンスなど）を遊べます。
ゲームは JavaScript で実装しており、一部は Phaser 3 を使用しています。

## 🌐 公開URL

- **本番環境:** https://portfolio-5ey.pages.dev/

## 🛠 技術スタック

### フロントエンド

- **フレームワーク:** Astro
- **言語:** TypeScript / HTML / CSS / JavaScript
- **ゲームエンジン:** Phaser 3（タワーディフェンス・レトロシューティング）
- **セキュリティ・フォーム:** Cloudflare Turnstile (SSR連携によるボット対策)

### バックエンド / インフラ

- **ホスティング・サーバーレス:** Cloudflare Pages (SSR対応・アダプター利用)
- **CMS:** microCMS (ヘッドレスCMSとして、プロフィール・制作物・資格・素材情報の管理に利用)
- **データ保存:** Cloudflare KV（お問い合わせフォームの送信回数制限）

### 開発環境・ツール

- **CI/CD:** GitHub Actions（毎日の定期ビルド）
- **品質管理:** ESLint / Stylelint / Prettier
- **エディタ・AIアシスタント:** Google Antigravity / Cursor / Google Gemini / Anthropic Claude / OpenAI ChatGPT

## 🎮 収録ゲーム

ポートフォリオ内で以下のブラウザゲームが遊べます。

1. **ローグライクカードゲーム** - デッキを構築しながらダンジョンを進むカードバトル
2. **タワーディフェンス** - ユニットを召喚して拠点を守るストラテジーゲーム
3. **横スクロールアクション** - ジャンプで障害物を避け、敵を踏んで倒しながら進むアクションゲーム
4. **タップでスコアアタック！** - 30秒の間に現れる的をタップするカジュアルゲーム
5. **レトロシューティング** - WAVEごとに迫る敵編隊を撃ち落とすインベーダー風シューティング

## 📁 ブランチ構成

| ブランチ        | 内容                                         |
| --------------- | -------------------------------------------- |
| `main`          | 最新の開発版（Astro + Cloudflare Pages SSR） |
| `v1.5-microcms` | 旧版: 静的HTML + microCMS連携                |
| `v1-static`     | 旧版: 静的HTMLのみの初期版                   |

## 📄 ページ構成

- `/` - トップページ
- `/profile` - 自己紹介・資格・スキル
- `/portfolio` - 制作実績・ゲーム一覧
  - `/portfolio/roguelike`
  - `/portfolio/tower-defense`
  - `/portfolio/run-action`
  - `/portfolio/minigame`
  - `/portfolio/retro-shooting`
- `/notes` - 備忘録（外部ブログ記事の一覧）
- `/contact` - お問い合わせ（デモフォーム）
- `/credits` - 使用素材・クレジット表記

## 🔒 セキュリティ

- Cloudflare Turnstileによるボット保護（お問い合わせフォーム）
- APIキーなどの環境変数はCloudflare Pagesの環境変数管理機能を使用し、セキュアに運用
