import type { WeatherPlace } from '@/lib/weatherPlaces';

export type WeatherDataType = 'forecast' | 'air';

/** Open-Meteo の URL。timezone=auto を付けると、時刻はその場所の現地時刻で返る */
export function getOpenMeteoUrl(type: WeatherDataType, { lat, lon }: WeatherPlace): string {
  const position = `latitude=${lat}&longitude=${lon}`;
  return type === 'air'
    ? `https://air-quality-api.open-meteo.com/v1/air-quality?${position}&current=pm2_5`
    : `https://api.open-meteo.com/v1/forecast?${position}&daily=temperature_2m_max,temperature_2m_min,uv_index_max,sunset&hourly=weather_code&timezone=auto&forecast_days=3`;
}
