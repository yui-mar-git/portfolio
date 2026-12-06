// Astro が生成する型定義を読み込む（Astro の標準構成）
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../.astro/types.d.ts" />

// Cloudflare のランタイム（Astro.locals.runtime）で参照する環境変数とバインディング
type CloudflareEnv = {
  PUBLIC_TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  // ダッシュボードでバインディングを設定していない環境では存在しない
  RATE_LIMIT_KV?: import('@cloudflare/workers-types').KVNamespace;
};

type CloudflareRuntime = import('@astrojs/cloudflare').Runtime<CloudflareEnv>;

// Astro.locals.runtime に Cloudflare のランタイムの型を付ける
declare namespace App {
  interface Locals {
    runtime: CloudflareRuntime['runtime'];
  }
}
