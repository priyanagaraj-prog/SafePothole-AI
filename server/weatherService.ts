import { WeatherData, WeatherCondition, WeatherForecastHour } from '../src/types.ts';

interface CacheEntry {
  data: WeatherData;
  expiresAt: number;
}

const weatherCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

// Map WMO weather interpretation code to user-friendly condition description
function mapWeatherCodeToCondition(code: number, rainMmh: number): WeatherCondition {
  if (code >= 95 || rainMmh >= 20) {
    return 'Severe Waterlogging';
  }
  if (code === 65 || code === 82 || rainMmh >= 8) {
    return 'Heavy Rain';
  }
  if ([51, 53, 55, 61, 63, 80, 81].includes(code) || rainMmh > 0.5) {
    return 'Moderate Rain';
  }
  return 'Normal Weather';
}

function getWeatherCodeLabel(code: number): string {
  switch (code) {
    case 0: return 'Clear Sky';
    case 1: return 'Mainly Clear';
    case 2: return 'Partly Cloudy';
    case 3: return 'Overcast';
    case 45:
    case 48: return 'Foggy';
    case 51: return 'Light Drizzle';
    case 53: return 'Moderate Drizzle';
    case 55: return 'Dense Drizzle';
    case 61: return 'Slight Rain';
    case 63: return 'Moderate Rain';
    case 65: return 'Heavy Rain';
    case 80: return 'Slight Rain Showers';
    case 81: return 'Moderate Showers';
    case 82: return 'Violent Showers';
    case 95: return 'Thunderstorm';
    case 96:
    case 99: return 'Severe Thunderstorm with Hail';
    default: return 'Fair Conditions';
  }
}

export async function getLiveWeather(lat: number = 13.0400, lng: number = 80.2400): Promise<WeatherData> {
  const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}`;
  const now = Date.now();

  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const defaultFallback: WeatherData = {
    id: `wea-fallback-${Date.now()}`,
    condition: 'Moderate Rain',
    rainfall_mmh: 12.0,
    temperature_c: 28.5,
    humidity_pct: 82,
    wind_speed_kmh: 14.0,
    apparent_temperature_c: 31.0,
    weather_code: 61,
    is_live: false,
    source: 'SafePothole AI Fallback Model (Open-Meteo Unavailable)',
    attribution: 'Weather data fallback model. Real-time powered by Open-Meteo.com (CC BY 4.0)',
    location_name: 'Chennai Metropolitan Region',
    latitude: lat,
    longitude: lng,
    updated_at: new Date().toISOString()
  };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation,temperature_2m,weather_code&forecast_days=1&timezone=auto`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SafePotholeAI/2.0 (Geospatial Safety System; open-meteo-compliant)'
      }
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      console.warn(`Open-Meteo returned status ${res.status}, using cached/fallback weather`);
      return defaultFallback;
    }

    const data = await res.json();
    const current = data.current;

    if (!current) {
      return defaultFallback;
    }

    const rainMmh = Number(current.rain ?? current.precipitation ?? 0);
    const weatherCode = Number(current.weather_code ?? 0);
    const condition = mapWeatherCodeToCondition(weatherCode, rainMmh);

    // Hourly forecast (next 6 intervals)
    const forecastHourly: WeatherForecastHour[] = [];
    if (data.hourly && Array.isArray(data.hourly.time)) {
      const times = data.hourly.time as string[];
      const precips = data.hourly.precipitation as number[];
      const temps = data.hourly.temperature_2m as number[];
      const codes = data.hourly.weather_code as number[];

      const currentIsoHour = new Date().toISOString().slice(0, 13);
      let startIndex = times.findIndex(t => t.startsWith(currentIsoHour));
      if (startIndex < 0) startIndex = 0;

      for (let i = startIndex; i < Math.min(times.length, startIndex + 6); i++) {
        forecastHourly.push({
          time: times[i],
          temperature_c: temps[i] ?? current.temperature_2m,
          precipitation_mm: precips[i] ?? 0,
          weather_code: codes[i] ?? weatherCode,
          condition: getWeatherCodeLabel(codes[i] ?? weatherCode)
        });
      }
    }

    const weatherResult: WeatherData = {
      id: `wea-${Date.now()}`,
      condition,
      rainfall_mmh: Math.round(rainMmh * 10) / 10,
      temperature_c: Math.round(Number(current.temperature_2m || 28) * 10) / 10,
      humidity_pct: Math.round(Number(current.relative_humidity_2m || 75)),
      wind_speed_kmh: Math.round(Number(current.wind_speed_10m || 10) * 10) / 10,
      apparent_temperature_c: Math.round(Number(current.apparent_temperature || current.temperature_2m || 28) * 10) / 10,
      weather_code: weatherCode,
      is_live: true,
      source: 'Open-Meteo API (Live Synoptic Feed)',
      attribution: 'Weather data by Open-Meteo.com (CC BY 4.0)',
      location_name: `Coordinates (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      latitude: lat,
      longitude: lng,
      updated_at: new Date().toISOString(),
      forecast_hourly: forecastHourly
    };

    weatherCache.set(cacheKey, {
      data: weatherResult,
      expiresAt: now + CACHE_TTL_MS
    });

    return weatherResult;
  } catch (err: any) {
    console.warn('Open-Meteo weather fetch error:', err.message);
    return defaultFallback;
  }
}
