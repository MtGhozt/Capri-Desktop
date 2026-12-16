'use strict';

// Optional city weather (Open-Meteo) and public holidays (Nager.Date). No API keys.
// Failures stay silent: temporal context and direct answers simply omit the data.

const WEATHER_TTL_MS = 30 * 60 * 1000;
const HOLIDAY_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 4000;

const WMO = {
  0: 'despejado', 1: 'mayormente despejado', 2: 'parcialmente nublado', 3: 'nublado',
  45: 'niebla', 48: 'niebla helada',
  51: 'llovizna leve', 53: 'llovizna', 55: 'llovizna fuerte',
  61: 'lluvia leve', 63: 'lluvia', 65: 'lluvia fuerte',
  71: 'nieve leve', 73: 'nieve', 75: 'nieve fuerte',
  80: 'chubascos leves', 81: 'chubascos', 82: 'chubascos fuertes',
  95: 'tormenta', 96: 'tormenta con granizo', 99: 'tormenta con granizo fuerte',
};

const WMO_EN = {
  0: 'clear', 1: 'mostly clear', 2: 'partly cloudy', 3: 'cloudy',
  45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow',
  80: 'light showers', 81: 'showers', 82: 'heavy showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};

function weatherLabel(code, speech = 'es') {
  const table = speech === 'en' ? WMO_EN : WMO;
  return table[Number(code)] || (speech === 'en' ? 'mixed conditions' : 'condiciones variables');
}

function willRain(code, precipProb) {
  const c = Number(code);
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(c)) return true;
  return Number(precipProb) >= 50;
}

// Sync detector for the multi-command splitter (same idea as parseReminderCommand).
function isWeatherOrHolidayQuestion(text) {
  const { normalizeCommandText } = require('./command-text');
  const said = normalizeCommandText(text);
  if (!said) return false;
  // no bare \btiempo\b ("no tengo tiempo", "hace tiempo que…")
  if (/\b(?:que\s+tiempo\s+hace|el\s+tiempo\s+(?:hoy|afuera|manana)|clima|temperatura|hace\s+frio|hace\s+calor|pronostico|weather|forecast|temperature)\b/.test(said)) {
    return true;
  }
  if (/\b(?:va\s+a\s+llover|esta\s+lloviendo|lluvia|raining|gonna\s+rain|going\s+to\s+rain)\b/.test(said)) return true;
  if (/\bllueve\b/.test(said) && !/\bllueve\s+de\b/.test(said)) return true;
  if (/\bllover\b/.test(said) || /\brain\b/.test(said)) return true;
  return /\b(?:feriado|feriados|holiday|holidays|festivo|festivos|dia\s+festivo)\b/.test(said);
}

function createWeather({
  fetchImpl = fetch,
  now = () => Date.now(),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  lang = () => 'es',
} = {}) {
  let geo = null; // { key, at, value }
  let forecast = null; // { key, at, value }
  const holidayCache = new Map(); // key → { at, value } (year and year+1 both stick)

  async function getJson(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'Capri-Desktop' },
        signal: controller.signal,
      });
      if (!res?.ok) return { offline: true };
      return { data: await res.json() };
    } catch {
      return { offline: true };
    } finally {
      clearTimeout(timer);
    }
  }

  function locFromHit(hit, place) {
    return {
      name: String(hit.name || place).trim(),
      country: String(hit.country || '').trim(),
      countryCode: String(hit.country_code || '').trim().toUpperCase(),
      latitude: hit.latitude,
      longitude: hit.longitude,
      timezone: String(hit.timezone || '').trim(),
    };
  }

  function speechLang() {
    return (typeof lang === 'function' ? lang() : lang) === 'en' ? 'en' : 'es';
  }

  function say(es, en) {
    return speechLang() === 'en' ? en : es;
  }

  function geoUrl(place) {
    const q = encodeURIComponent(String(place).trim());
    return `https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=1&language=${speechLang()}&format=json`;
  }

  async function geocode(place) {
    const key = `${speechLang()}:${String(place || '').trim().toLowerCase()}`;
    if (key === `${speechLang()}:`) return null;
    if (geo && geo.key === key && now() - geo.at < WEATHER_TTL_MS) return geo.value;
    const result = await getJson(geoUrl(place));
    if (result.offline) return null; // do not cache: retry when the net comes back
    const hit = result.data?.results?.[0];
    if (!hit || !Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) {
      geo = { key, at: now(), value: null };
      return null;
    }
    const value = locFromHit(hit, place);
    geo = { key, at: now(), value };
    return value;
  }

  // Settings hint: resolved "City, Country", notFound, or offline (no spam).
  async function resolvePlace(place) {
    const raw = String(place || '').trim();
    if (!raw) return { ok: true, label: '' };
    const key = `${speechLang()}:${raw.toLowerCase()}`;
    if (geo && geo.key === key && now() - geo.at < WEATHER_TTL_MS) {
      if (geo.value) {
        return {
          ok: true,
          label: [geo.value.name, geo.value.country].filter(Boolean).join(', '),
          loc: geo.value,
        };
      }
      return { notFound: true };
    }
    const result = await getJson(geoUrl(raw));
    if (result.offline) return { offline: true };
    const hit = result.data?.results?.[0];
    if (!hit || !Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) {
      geo = { key, at: now(), value: null };
      return { notFound: true };
    }
    const value = locFromHit(hit, raw);
    geo = { key, at: now(), value };
    return {
      ok: true,
      label: [value.name, value.country].filter(Boolean).join(', '),
      loc: value,
    };
  }

  async function loadForecast(place, timeZone) {
    const loc = await geocode(place);
    if (!loc) return null;
    const zone = String(timeZone || loc.timezone || 'auto');
    const key = `${loc.latitude},${loc.longitude},${zone}`;
    if (forecast && forecast.key === key && now() - forecast.at < WEATHER_TTL_MS) {
      return { loc, weather: forecast.value };
    }
    const params = new URLSearchParams({
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      timezone: zone || 'auto',
      current: 'temperature_2m,weather_code,precipitation_probability',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      forecast_days: '2',
    });
    const result = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
    const json = result.data;
    if (result.offline || !json?.current || !json?.daily) {
      forecast = { key, at: now(), value: null };
      return null;
    }
    const value = {
      currentTemp: json.current.temperature_2m,
      currentCode: json.current.weather_code,
      currentPrecip: json.current.precipitation_probability,
      days: (json.daily.time || []).map((date, i) => ({
        date,
        code: json.daily.weather_code?.[i],
        tmax: json.daily.temperature_2m_max?.[i],
        tmin: json.daily.temperature_2m_min?.[i],
        precip: json.daily.precipitation_probability_max?.[i],
      })),
    };
    forecast = { key, at: now(), value };
    return { loc, weather: value };
  }

  async function loadHolidays(countryCode, year) {
    const code = String(countryCode || '').trim().toUpperCase();
    const y = Number(year);
    if (!code || !Number.isFinite(y)) return null;
    const key = `${code}:${y}`;
    const hit = holidayCache.get(key);
    if (hit && now() - hit.at < HOLIDAY_TTL_MS) return hit.value;
    const result = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${y}/${code}`);
    const json = result.data;
    if (result.offline || !Array.isArray(json)) {
      holidayCache.set(key, { at: now(), value: null });
      return null;
    }
    const value = json.map((item) => ({
      date: String(item.date || ''),
      name: String(item.localName || item.name || '').trim(),
    })).filter((item) => item.date && item.name);
    holidayCache.set(key, { at: now(), value });
    return value;
  }

  function formatWeatherLine(loc, weather) {
    if (!loc || !weather) return '';
    const where = [loc.name, loc.country].filter(Boolean).join(', ');
    const today = weather.days[0];
    const label = weatherLabel(weather.currentCode, speechLang());
    const bits = [
      say(
        `Clima en ${where}: ${Math.round(weather.currentTemp)}°C, ${label}`,
        `Weather in ${where}: ${Math.round(weather.currentTemp)}°C, ${label}`,
      ),
    ];
    if (today && Number.isFinite(today.precip)) {
      const pct = Math.round(today.precip);
      bits.push(say(`hoy probabilidad de lluvia ${pct}%`, `today rain chance ${pct}%`));
    }
    if (today && Number.isFinite(today.tmax) && Number.isFinite(today.tmin)) {
      const high = Math.round(today.tmax);
      const low = Math.round(today.tmin);
      bits.push(say(`máx ${high}°C / mín ${low}°C`, `high ${high}°C / low ${low}°C`));
    }
    return `${bits.join('; ')}.`;
  }

  function spokenDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return String(iso || '');
    try {
      return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
        .toLocaleDateString(speechLang(), { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return m[0];
    }
  }

  function formatHolidayLine(list, { fromDate, limit = 3 } = {}) {
    if (!Array.isArray(list) || !list.length) return '';
    const start = String(fromDate || '').slice(0, 10);
    const upcoming = list.filter((item) => !start || item.date >= start).slice(0, limit);
    if (!upcoming.length) return '';
    const names = upcoming.map((item) => `${spokenDate(item.date)} ${item.name}`).join('; ');
    return say(`Feriados próximos: ${names}.`, `Upcoming holidays: ${names}.`);
  }

  async function contextSnippet({ place, timeZone, at = new Date(now()) } = {}) {
    const city = String(place || '').trim();
    if (!city) return '';
    const packed = await loadForecast(city, timeZone);
    if (!packed?.weather) return '';
    const parts = [formatWeatherLine(packed.loc, packed.weather)];
    // local calendar day for "from"
    const localDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || packed.loc.timezone || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(at);
    const year = Number(localDay.slice(0, 4));
    const days = await loadHolidays(packed.loc.countryCode, year);
    const nextYear = await loadHolidays(packed.loc.countryCode, year + 1);
    const merged = [...(days || []), ...(nextYear || [])];
    const holiday = formatHolidayLine(merged, { fromDate: localDay });
    if (holiday) parts.push(holiday);
    parts.push(say(
      'Usá solo estos datos de clima/feriados; si no están, no inventes. Respondé en carácter (Capri) con esos hechos, sin inventar.',
      'Use only these weather and holiday facts; if they are missing, do not invent them. Answer in character (Capri) with those facts.',
    ));
    return parts.filter(Boolean).join(' ');
  }

  async function answerDirect(text, { place, timeZone, at = new Date(now()) } = {}) {
    const { normalizeCommandText } = require('./command-text');
    const said = normalizeCommandText(text);
    if (!said || !isWeatherOrHolidayQuestion(said)) return null;
    const city = String(place || '').trim();
    if (!city) {
      return say(
        'Configurá una ciudad en Ajustes › Comportamiento (junto a la zona horaria) y te digo.',
        "Set a city in Settings › Behavior (next to the time zone) and I'll tell you.",
      );
    }
    const isHolidayQuestion = /\b(feriado|feriados|holiday|holidays|festivo|festivos|dia\s+festivo)\b/.test(said);

    const packed = await loadForecast(city, timeZone);
    if (!packed?.weather) {
      return say(
        'Ahora no puedo consultar el clima; intentá de nuevo cuando haya red.',
        "I can't check the weather right now; try again when you're online.",
      );
    }
    const { loc, weather } = packed;
    const localDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || loc.timezone || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(at);
    const tomorrow = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || loc.timezone || 'UTC',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date(at.getTime() + 86400000));

    if (isHolidayQuestion) {
      const year = Number(localDay.slice(0, 4));
      const days = await loadHolidays(loc.countryCode, year);
      const nextYear = await loadHolidays(loc.countryCode, year + 1);
      const merged = [...(days || []), ...(nextYear || [])];
      if (!merged.length) {
        return say('No pude consultar los feriados ahora.', "I couldn't check the holidays right now.");
      }
      const askTomorrow = /\b(?:manana|tomorrow)\b/.test(said);
      const day = askTomorrow ? tomorrow : localDay;
      const hit = merged.find((item) => item.date === day);
      if (/\b(?:hoy|manana|today|tomorrow)\b/.test(said) || askTomorrow) {
        const when = askTomorrow ? say('Mañana', 'Tomorrow') : say('Hoy', 'Today');
        return hit
          ? say(`${when} es feriado: ${hit.name}.`, `${when} is a holiday: ${hit.name}.`)
          : say(`${when} no es feriado.`, `${when} is not a holiday.`);
      }
      const line = formatHolidayLine(merged, { fromDate: localDay, limit: 5 });
      return line || say('No hay feriados próximos en la lista.', 'No upcoming holidays on the list.');
    }

    const askTomorrow = /\b(?:manana|tomorrow)\b/.test(said);
    const day = weather.days.find((d) => d.date === (askTomorrow ? tomorrow : localDay)) || weather.days[askTomorrow ? 1 : 0];
    if (!day) return formatWeatherLine(loc, weather);

    if (/\b(?:llueve|llover|lluvia|va\s+a\s+llover|rain|raining)\b/.test(said)) {
      const rain = willRain(day.code, day.precip);
      const when = askTomorrow ? say('Mañana', 'Tomorrow') : say('Hoy', 'Today');
      const pct = Number.isFinite(day.precip) ? Math.round(day.precip) : null;
      const prob = pct == null ? '' : say(` (probabilidad ${pct}%)`, ` (chance ${pct}%)`);
      return rain
        ? say(`${when} sí apunta a lluvia en ${loc.name}${prob}.`, `${when} looks like rain in ${loc.name}${prob}.`)
        : say(`${when} no parece que llueva en ${loc.name}${prob}.`, `${when} doesn't look like rain in ${loc.name}${prob}.`);
    }

    return formatWeatherLine(loc, weather);
  }

  function clearCache() {
    geo = forecast = null;
    holidayCache.clear();
  }

  return {
    contextSnippet,
    answerDirect,
    resolvePlace,
    formatWeatherLine,
    formatHolidayLine,
    weatherLabel,
    willRain,
    clearCache,
    WEATHER_TTL_MS,
    HOLIDAY_TTL_MS,
  };
}

module.exports = {
  createWeather, weatherLabel, willRain, isWeatherOrHolidayQuestion,
  WEATHER_TTL_MS, HOLIDAY_TTL_MS,
};
