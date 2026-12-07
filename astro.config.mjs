import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  // 画像は変換せずにそのまま配信する（<Image> を使っておらず、Cloudflare Images も不要なため）
  adapter: cloudflare({ imageService: 'passthrough' }),
  site: 'https://portfolio-5ey.pages.dev',
});
