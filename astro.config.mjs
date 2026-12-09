import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  // 画像は変換せずにそのまま配信する（<Image> を使っておらず、Cloudflare Images も不要なため）
  adapter: cloudflare({ imageService: 'passthrough' }),
  // セッション機能は使わないため無効にする（有効だとセッション用の KV が自動で作られる）
  session: false,
  site: 'https://portfolio.yui-mar.workers.dev',
});
