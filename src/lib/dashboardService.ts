// src/lib/dashboardService.ts
import { getOpenMeteoUrl, type WeatherDataType } from '@/lib/openMeteo';
import type { WeatherPlace, WeatherPlaceSelection } from '@/lib/weatherPlaces';

interface Weather {
  max: number;
  min: number;
  currentCond: string;
  /** いまより先の、6時間ごとの予報3つ */
  upcoming: { time: string; cond: string }[];
  uvIndex: number;
  uvLabel: string;
  sunset: string;
}

interface AirQuality {
  pm25: number;
  pm25Label: string;
}

/** Open-Meteo の応答のうち、使う項目。時刻はすべて、その場所の現地時刻 */
interface Forecast {
  utc_offset_seconds: number;
  hourly: { time: string[]; weather_code: number[] };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    uv_index_max: number[];
    sunset: string[];
  };
}

interface FetchedWeather extends WeatherPlaceSelection {
  forecast: Forecast | null;
  air: AirQuality | null;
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
    res = await fetch(`/api/weather?place=${place.id}&type=${type}`);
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

async function fetchForecast(place: WeatherPlace): Promise<Forecast | null> {
  try {
    const { utc_offset_seconds, hourly, daily } = await fetchWeatherData('forecast', place);
    return { utc_offset_seconds, hourly, daily };
  } catch (err) {
    console.warn('Weather APIの取得に失敗しました:', err);
    return null;
  }
}

const HOUR = 60 * 60 * 1000;
const FORECAST_INTERVAL = 6 * HOUR;

/** 予報の中から、その場所の「いま」に合う値を取り出す */
function pickWeather({ utc_offset_seconds, hourly, daily }: Forecast): Weather {
  // 現地時刻を UTC とみなした値にし、toISOString() で API と同じ書式の現地時刻を得る
  const localNow = Date.now() + utc_offset_seconds * 1000;
  const toLocalTime = (time: number) => new Date(time).toISOString();

  const getCondition = (time: number) => {
    const hour = `${toLocalTime(time).slice(0, 13)}:00`;
    return parseWmoCode(hourly.weather_code[hourly.time.indexOf(hour)]);
  };
  const lastSlot = Math.floor(localNow / FORECAST_INTERVAL) * FORECAST_INTERVAL;
  const upcoming = [1, 2, 3].map((step) => {
    const time = lastSlot + step * FORECAST_INTERVAL;
    return { time: toLocalTime(time).slice(11, 16), cond: getCondition(time) };
  });

  const today = daily.time.indexOf(toLocalTime(localNow).slice(0, 10));
  const uvIndex = Math.round(daily.uv_index_max[today] * 100) / 100;
  return {
    max: Math.round(daily.temperature_2m_max[today]),
    min: Math.round(daily.temperature_2m_min[today]),
    currentCond: getCondition(localNow),
    upcoming,
    uvIndex,
    uvLabel: getUvLabel(uvIndex),
    sunset: daily.sunset[today].slice(11, 16),
  };
}

const toLocalWeather = ({ forecast, ...rest }: FetchedWeather): LocalWeather => ({
  ...rest,
  weather: forecast && pickWeather(forecast),
});

const CACHE_KEY = 'local_weather_cache_v3';
const CACHE_LIFETIME = 3 * HOUR;

function readCache(): FetchedWeather | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return cached && Date.now() - cached.fetchedAt < CACHE_LIFETIME ? cached.data : null;
  } catch {
    return null;
  }
}

async function loadWeather(selection: WeatherPlaceSelection): Promise<FetchedWeather> {
  const [forecast, air] = await Promise.all([
    fetchForecast(selection.place),
    fetchAirQuality(selection.place),
  ]);
  const data = { ...selection, forecast, air };

  try {
    // 取得に失敗した結果は残さず、次に見たときに取り直す
    if (forecast && air) {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), data }));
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

/** 選んだ場所（選んでいなければアクセス元に近い場所）の天気。一度取った予報は、3時間使い回す */
export async function getLocalWeather(): Promise<LocalWeather> {
  return toLocalWeather(readCache() ?? (await loadWeather(await requestPlace())));
}

/** 場所を選び直して、その天気を返す。空文字を渡すと、自動の判定に戻す */
export async function selectWeatherPlace(placeId: string): Promise<LocalWeather> {
  const body = new FormData();
  body.set('place', placeId);
  return toLocalWeather(await loadWeather(await requestPlace({ method: 'POST', body })));
}
