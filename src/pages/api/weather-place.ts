import type { APIContext, APIRoute } from 'astro';
import {
  DEFAULT_PLACE_ID,
  detectPlace,
  findPlace,
  type WeatherPlaceSelection,
} from '@/lib/weatherPlaces';

export const prerender = false;

const COOKIE_NAME = 'weather_place';

// ブラウザ側の JavaScript で書いた Cookie は、Safari では7日ほどで消えるため、サーバーから保存する
function savePlace(cookies: APIContext['cookies'], id: string) {
  cookies.set(COOKIE_NAME, id, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: true,
    httpOnly: true,
  });
}

function respond(request: Request, selectedId?: string): Response {
  const selected = findPlace(selectedId);
  // cf は Cloudflare がリクエストに付けるアクセス元の情報。判定に使うだけで、保存はしない
  const { cf } = request as Request & { cf?: Parameters<typeof detectPlace>[0] };
  const place = selected ?? detectPlace(cf ?? {}) ?? findPlace(DEFAULT_PLACE_ID);
  if (!place) return new Response(null, { status: 500 });

  const selection: WeatherPlaceSelection = { place, isAuto: !selected };
  return Response.json(selection, { headers: { 'Cache-Control': 'private, no-store' } });
}

export const GET: APIRoute = ({ request, cookies }) => {
  const savedId = cookies.get(COOKIE_NAME)?.value;
  // 使い続けている間は期限が切れないよう、読むたびに保存し直す
  if (savedId && findPlace(savedId)) savePlace(cookies, savedId);
  return respond(request, savedId);
};

/** 選んだ場所を保存する。place が空なら保存を消し、自動の判定に戻す */
export const POST: APIRoute = async ({ request, cookies }) => {
  const id = (await request.formData()).get('place');
  if (typeof id !== 'string' || (id !== '' && !findPlace(id))) {
    return new Response(null, { status: 400 });
  }

  if (id) savePlace(cookies, id);
  else cookies.delete(COOKIE_NAME, { path: '/' });
  return respond(request, id);
};
