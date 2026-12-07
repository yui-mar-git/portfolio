// Astro が生成する型定義を読み込む（Astro の標準構成）
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../.astro/types.d.ts" />

// Cloudflare Workers の環境変数とバインディング（`import { env } from 'cloudflare:workers'` で参照する）
declare module 'cloudflare:workers' {
  export const env: {
    PUBLIC_TURNSTILE_SITE_KEY?: string;
    TURNSTILE_SECRET_KEY?: string;
    // バインディングを設定していない環境では存在しない
    RATE_LIMIT_KV?: import('@cloudflare/workers-types').KVNamespace;
  };
}
