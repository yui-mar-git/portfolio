import type { APIRoute } from 'astro';
import { getOpenMeteoUrl } from '@/lib/openMeteo';
import { DEFAULT_PLACE_ID, findPlace } from '@/lib/weatherPlaces';

export const prerender = false;

/**
 * Cloudflare Workers 上で動作する Weather API プロキシ
 * 外部の Open-Meteo API を安全に中継し、キャッシュ・レスポンスヘッダーを付与して返却する
 */
export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const type = url.searchParams.get('type') === 'air' ? 'air' : 'forecast';
    const place = findPlace(url.searchParams.get('place') ?? DEFAULT_PLACE_ID);
    if (!place) {
      return new Response(JSON.stringify({ error: 'Unknown place' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const response = await fetch(getOpenMeteoUrl(type, place), {
      headers: {
        'User-Agent': 'Portfolio-WeatherProxy/1.0',
      },
    });

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: `Upstream API returned status ${response.status}` }),
        {
          status: response.status,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    const data = await response.json();

    // 1時間 (3600秒) のエッジキャッシュを指示するレスポンスヘッダーを付与
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('Weather Proxy Error:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch weather proxy data' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
