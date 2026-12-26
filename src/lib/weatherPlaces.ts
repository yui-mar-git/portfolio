import countries from '@/data/weather-places.json';

export interface WeatherPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

/** 使う場所と、それを自動で決めたかどうか */
export interface WeatherPlaceSelection {
  place: WeatherPlace;
  isAuto: boolean;
}

export const DEFAULT_PLACE_ID = 'JP-13';

/** 場所は日本の47都道府県（県庁所在地の座標）と、海外の主な都市。座標は GeoNames のデータから取った */
export { countries as weatherCountries };

export const findPlace = (id: string | null | undefined): WeatherPlace | undefined =>
  countries.flatMap(({ places }) => places).find((place) => place.id === id);

/** 近い順を比べるためだけの値。経度の差は、180度線をまたぐ場合と、緯度が高いほど縮むことを考える */
function getDistance(place: WeatherPlace, lat: number, lon: number): number {
  const lonGap = Math.abs(place.lon - lon);
  const eastWest = Math.min(lonGap, 360 - lonGap) * Math.cos((lat * Math.PI) / 180);
  return Math.hypot(place.lat - lat, eastWest);
}

interface VisitorLocation {
  country?: string;
  /** 都道府県の番号（ISO 3166-2。東京なら 13） */
  regionCode?: string;
  latitude?: string;
  longitude?: string;
}

/** アクセス元の国の中から、一番近い場所を選ぶ。分からないときや、一覧にない国のときは undefined */
export function detectPlace(location: VisitorLocation): WeatherPlace | undefined {
  const { country, regionCode, latitude, longitude } = location;

  if (country === 'JP' && regionCode) {
    const prefecture = findPlace(`JP-${regionCode.padStart(2, '0')}`);
    if (prefecture) return prefecture;
  }

  const places = countries.find(({ code }) => code === country)?.places;
  if (!places || !latitude || !longitude) return undefined;

  const lat = Number(latitude);
  const lon = Number(longitude);
  return places.toSorted((a, b) => getDistance(a, lat, lon) - getDistance(b, lat, lon))[0];
}
