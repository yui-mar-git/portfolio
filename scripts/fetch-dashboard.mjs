import fs from 'fs/promises';
import path from 'path';

// APIs to fetch
const WEATHER_API =
  'https://api.open-meteo.com/v1/forecast?latitude=35.6895&longitude=139.6917&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,uv_index_max&hourly=weather_code&timezone=Asia%2FTokyo';
const AIR_QUALITY_API =
  'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=35.6895&longitude=139.6917&current=pm2_5';
const SUNSET_API = (y, m, d) =>
  `https://api.sunrise-sunset.org/json?lat=35.6895&lng=139.6917&date=${y}-${m}-${d}&formatted=0`;

const condMap = {
  0: '快晴☀️',
  1: '晴れ🌤️',
  2: '一部曇り⛅',
  3: '曇り☁️',
  45: '霧🌫️',
  48: '霧🌫️',
  51: '小雨🌦️',
  53: '雨🌧️',
  55: '強雨🌧️',
  61: '小雨🌦️',
  63: '雨🌧️',
  65: '強雨🌧️',
  71: '小雪🌨️',
  73: '雪❄️',
  75: '大雪❄️',
  80: 'にわか雨🌦️',
  81: '雨🌧️',
  82: '強いにわか雨🌧️',
  95: '雷雨⛈️',
  96: '雷雨⛈️',
  99: '雷雨⛈️',
};

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (e) {
      console.warn(`Fetch failed for ${url}, attempt ${i + 1}:`, e.message);
      if (i === retries - 1) throw e;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function fetchWeather() {
  const data = await fetchWithRetry(WEATHER_API);
  const currentTemp = data.current.temperature_2m;
  const currentCond = condMap[data.current.weather_code] || '不明';
  const max = data.daily.temperature_2m_max[0];
  const min = data.daily.temperature_2m_min[0];
  const uvIndex = data.daily.uv_index_max[0];
  const uvLabel =
    uvIndex < 3
      ? '低い'
      : uvIndex < 6
        ? '中程度'
        : uvIndex < 8
          ? '強い'
          : uvIndex < 11
            ? '非常に強い'
            : '極端に強い';

  const hours = data.hourly.time;
  const morn = hours.findIndex((t) => t.endsWith('T06:00'));
  const noon = hours.findIndex((t) => t.endsWith('T12:00'));
  const eve = hours.findIndex((t) => t.endsWith('T18:00'));
  const mornCond = morn >= 0 ? condMap[data.hourly.weather_code[morn]] || '不明' : '';
  const noonCond = noon >= 0 ? condMap[data.hourly.weather_code[noon]] || '不明' : '';
  const eveCond = eve >= 0 ? condMap[data.hourly.weather_code[eve]] || '不明' : '';

  return { currentTemp, currentCond, max, min, uvIndex, uvLabel, mornCond, noonCond, eveCond };
}

async function fetchAirQuality() {
  const data = await fetchWithRetry(AIR_QUALITY_API);
  const pm25 = data.current.pm2_5;
  const pm25Label = pm25 < 12 ? '良い' : pm25 < 35 ? '普通' : pm25 < 55 ? '悪い' : '非常に悪い';

  return { pm25, pm25Label };
}

async function fetchSunset() {
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  const d = today.getDate();
  const data = await fetchWithRetry(SUNSET_API(y, m, d));
  const sunset = new Date(data.results.sunset);

  const jst = new Date(sunset.getTime() + 9 * 60 * 60 * 1000);
  const hh = String(jst.getUTCHours()).padStart(2, '0');
  const mm = String(jst.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

async function main() {
  try {
    console.log('Fetching weather data...');
    const weather = await fetchWeather();
    const air = await fetchAirQuality();
    const sunset = await fetchSunset();

    // Get Moon Age
    const today = new Date();
    const base = new Date(2026, 0, 19, 4, 53, 0);
    const diff = (today.getTime() - base.getTime()) / (1000 * 60 * 60 * 24);
    const age = ((diff % 29.53) + 29.53) % 29.53;
    let moonStr = '🌑 新月';
    if (age > 1.5 && age <= 6) moonStr = '🌒 三日月';
    else if (age > 6 && age <= 9.5) moonStr = '🌓 上弦の月';
    else if (age > 9.5 && age <= 13) moonStr = '🌔 十三夜月';
    else if (age > 13 && age <= 16.5) moonStr = '🌕 満月';
    else if (age > 16.5 && age <= 20) moonStr = '🌖 十六夜月';
    else if (age > 20 && age <= 23.5) moonStr = '🌗 下弦の月';
    else if (age > 23.5 && age <= 27) moonStr = '🌘 有明月';

    // Output Data
    const output = {
      weather,
      air,
      sunset,
      moonStr,
    };

    const outPath = path.join(process.cwd(), 'src', 'data', 'dashboard.json');
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, JSON.stringify(output, null, 2), 'utf-8');
    console.log(`Successfully saved weather data to ${outPath}`);
  } catch (err) {
    console.error('Failed to fetch dashboard data:', err);
    process.exit(1);
  }
}

await main();
