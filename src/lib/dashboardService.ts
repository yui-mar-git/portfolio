// src/lib/dashboardService.ts
import { getCalendarInfo } from '@/lib/dashboard';
import { getOpenMeteoUrl, type WeatherDataType } from '@/lib/openMeteo';
import type { WeatherPlace, WeatherPlaceSelection } from '@/lib/weatherPlaces';

interface Weather {
  max: number;
  min: number;
  mornCond: string;
  noonCond: string;
  eveCond: string;
  uvIndex: number;
  uvLabel: string;
  sunset: string;
}

interface AirQuality {
  pm25: number;
  pm25Label: string;
}

export interface LocalWeather extends WeatherPlaceSelection {
  /** 取得できなかったときは null */
  weather: Weather | null;
  air: AirQuality | null;
}

// WMOコード変換 (アイコン絵文字付き)
function parseWmoCode(code: number): string {
  if (code === 0) return '快晴☀️';
  if (code === 1 || code === 2) return '晴れ☀️';
  if (code === 3) return '曇り☁️';
  if (code === 45 || code === 48) return '霧🌫️';
  if (code >= 51 && code <= 55) return '小雨🌦️';
  if ((code >= 56 && code <= 67) || (code >= 80 && code <= 82)) return '雨🌧️';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return '雪❄️';
  if (code >= 95 && code <= 99) return '雷雨🌩️';
  return '晴れ☀️';
}

// UV インデックス ラベル判定
function getUvLabel(uv: number): string {
  if (uv < 3) return '弱い';
  if (uv < 6) return '中程度';
  if (uv < 8) return '強い';
  if (uv < 11) return '非常に強い';
  return '極端に強い';
}

// PM2.5 レベル判定 (元データと同じ日本語表記)
function getPm25Label(pm25: number): string {
  if (pm25 <= 12.0) return '良い';
  if (pm25 <= 35.4) return '普通';
  if (pm25 <= 55.4) return 'やや高い';
  return '高い';
}

// サイトの API を優先し、失敗したら Open-Meteo から直接取る
async function fetchWeatherData(type: WeatherDataType, place: WeatherPlace) {
  const directUrl = getOpenMeteoUrl(type, place);
  let res: Response;
  try {
    res = await fetch(`/api/weather?type=${type}&place=${place.id}`);
    if (!res.ok) res = await fetch(directUrl);
  } catch {
    res = await fetch(directUrl);
  }
  if (!res.ok) throw new Error(`Weather API status: ${res.status}`);
  return res.json();
}

async function fetchAirQuality(place: WeatherPlace): Promise<AirQuality | null> {
  try {
    const data = await fetchWeatherData('air', place);
    const pm25 = Math.round(data.current.pm2_5 * 10) / 10;
    return { pm25, pm25Label: getPm25Label(pm25) };
  } catch (err) {
    console.warn('Air Quality APIの取得に失敗しました:', err);
    return null;
  }
}

async function fetchWeather(place: WeatherPlace): Promise<Weather | null> {
  try {
    const { daily, hourly } = await fetchWeatherData('forecast', place);
    const uvIndex = Math.round(daily.uv_index_max[0] * 100) / 100;
    return {
      max: Math.round(daily.temperature_2m_max[0]),
      min: Math.round(daily.temperature_2m_min[0]),
      mornCond: parseWmoCode(hourly.weathercode[6]),
      noonCond: parseWmoCode(hourly.weathercode[12]),
      eveCond: parseWmoCode(hourly.weathercode[18]),
      uvIndex,
      uvLabel: getUvLabel(uvIndex),
      sunset: daily.sunset[0].split('T')[1].slice(0, 5),
    };
  } catch (err) {
    console.warn('Weather APIの取得に失敗しました:', err);
    return null;
  }
}

const CACHE_KEY = 'local_weather_cache_v1';

function readCache(): LocalWeather | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return cached?.dateKey === getCalendarInfo().dateStr ? cached.data : null;
  } catch {
    return null;
  }
}

async function loadWeather(selection: WeatherPlaceSelection): Promise<LocalWeather> {
  const [weather, air] = await Promise.all([
    fetchWeather(selection.place),
    fetchAirQuality(selection.place),
  ]);
  const data = { ...selection, weather, air };

  try {
    // 取得に失敗した結果は残さず、次に見たときに取り直す
    if (weather && air) {
      const dateKey = getCalendarInfo().dateStr;
      localStorage.setItem(CACHE_KEY, JSON.stringify({ dateKey, data }));
    } else {
      localStorage.removeItem(CACHE_KEY);
    }
  } catch {
    // 保存できない設定のブラウザでは、毎回取得する
  }

  return data;
}

async function requestPlace(init?: RequestInit): Promise<WeatherPlaceSelection> {
  const res = await fetch('/api/weather-place', init);
  if (!res.ok) throw new Error(`Weather place API status: ${res.status}`);
  return res.json();
}

/** 選んだ場所（選んでいなければアクセス元に近い場所）の天気。同じ日のうちは、一度取った値を使う */
export async function getLocalWeather(): Promise<LocalWeather> {
  return readCache() ?? loadWeather(await requestPlace());
}

/** 場所を選び直して、その天気を返す。空文字を渡すと、自動の判定に戻す */
export async function selectWeatherPlace(placeId: string): Promise<LocalWeather> {
  const body = new FormData();
  body.set('place', placeId);
  return loadWeather(await requestPlace({ method: 'POST', body }));
}
