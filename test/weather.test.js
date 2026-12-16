'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createWeather, weatherLabel, willRain } = require('../src/main/weather');
const { temporalContext } = require('../src/main/llm');

const GEO = {
  results: [{
    name: 'Madrid', country: 'España', country_code: 'ES',
    latitude: 40.42, longitude: -3.70, timezone: 'Europe/Madrid',
  }],
};

const FORECAST = {
  current: { temperature_2m: 24.2, weather_code: 61, precipitation_probability: 80 },
  daily: {
    time: ['2026-11-08', '2026-11-09'],
    weather_code: [61, 0],
    temperature_2m_max: [27, 29],
    temperature_2m_min: [19, 18],
    precipitation_probability_max: [80, 10],
  },
};

const HOLIDAYS = [
  { date: '2026-11-08', localName: 'Feriado de prueba', name: 'Test' },
  { date: '2026-12-25', localName: 'Navidad', name: 'Christmas' },
];

function mockFetch(map) {
  return async (url) => {
    const href = String(url);
    for (const [needle, body] of map) {
      if (href.includes(needle)) {
        return { ok: true, json: async () => body };
      }
    }
    return { ok: false, status: 404, json: async () => null };
  };
}

test('spoken weather is English when lang is en', async () => {
  const weather = createWeather({
    lang: () => 'en',
    now: () => Date.parse('2026-11-08T18:00:00.000Z'),
    fetchImpl: mockFetch([
      ['geocoding-api.open-meteo.com', GEO],
      ['api.open-meteo.com', FORECAST],
      ['date.nager.at', HOLIDAYS],
    ]),
  });
  const at = new Date('2026-11-08T18:00:00.000Z');
  const rain = await weather.answerDirect('will it rain today?', {
    place: 'Madrid', timeZone: 'Europe/Madrid', at,
  });
  assert.match(rain, /Today looks like rain in Madrid/);
  assert.match(rain, /chance 80%/);
  assert.doesNotMatch(rain, /lluvia|probabilidad|Clima/);
  const holiday = await weather.answerDirect('is today a holiday?', {
    place: 'Madrid', timeZone: 'Europe/Madrid', at,
  });
  assert.match(holiday, /Today is a holiday: Feriado de prueba/);
  const snippet = await weather.contextSnippet({ place: 'Madrid', timeZone: 'Europe/Madrid', at });
  assert.match(snippet, /Weather in Madrid/);
  assert.match(snippet, /light rain/);
  assert.match(snippet, /Upcoming holidays/);
  assert.doesNotMatch(snippet, /Clima en|Feriados|no inventes/);
  assert.match(
    await weather.answerDirect('weather tomorrow', { place: '', timeZone: 'Europe/Madrid', at }),
    /Set a city in Settings/,
  );
});

test('WMO labels and rain heuristic', () => {
  assert.equal(weatherLabel(61), 'lluvia leve');
  assert.equal(willRain(61, 10), true);
  assert.equal(willRain(0, 80), true);
  assert.equal(willRain(0, 10), false);
});

test('context snippet includes weather and holidays when online', async () => {
  const weather = createWeather({
    now: () => Date.parse('2026-11-08T18:00:00.000Z'),
    fetchImpl: mockFetch([
      ['geocoding-api.open-meteo.com', GEO],
      ['api.open-meteo.com', FORECAST],
      ['date.nager.at', HOLIDAYS],
    ]),
  });
  const text = await weather.contextSnippet({
    place: 'Madrid, España',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(text, /Clima en Madrid/);
  assert.match(text, /24°C/);
  assert.match(text, /lluvia/i);
  assert.match(text, /Feriados próximos/);
  assert.match(text, /no inventes/i);

  const withExtras = temporalContext({
    now: new Date('2026-11-08T18:00:00.000Z'),
    timeZone: 'Europe/Madrid',
    extras: text,
  });
  assert.match(withExtras, /Hora local/);
  assert.match(withExtras, /Clima en Madrid/);
});

test('offline or empty place: silent empty context, honest direct answers', async () => {
  const offline = createWeather({
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(await offline.contextSnippet({ place: 'Madrid' }), '');
  assert.match(
    await offline.answerDirect('¿va a llover hoy?', { place: 'Madrid' }),
    /no puedo consultar el clima/i,
  );

  const empty = createWeather({
    fetchImpl: mockFetch([
      ['geocoding-api.open-meteo.com', GEO],
      ['api.open-meteo.com', FORECAST],
    ]),
  });
  assert.equal(await empty.contextSnippet({ place: '' }), '');
  assert.match(
    await empty.answerDirect('¿mañana es feriado?', { place: '' }),
    /Configurá una ciudad/i,
  );
});

test('direct rain and holiday questions use real data', async () => {
  const weather = createWeather({
    now: () => Date.parse('2026-11-08T18:00:00.000Z'),
    fetchImpl: mockFetch([
      ['geocoding-api.open-meteo.com', GEO],
      ['api.open-meteo.com', FORECAST],
      ['date.nager.at', HOLIDAYS],
    ]),
  });
  const rain = await weather.answerDirect('¿va a llover hoy?', {
    place: 'Madrid',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(rain, /sí apunta a lluvia/i);
  assert.match(rain, /probabilidad/i);
  assert.doesNotMatch(rain, /chance/i);

  const dry = await weather.answerDirect('¿va a llover mañana?', {
    place: 'Madrid',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(dry, /no parece que llueva/i);

  const holiday = await weather.answerDirect('¿hoy es feriado?', {
    place: 'Madrid',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(holiday, /es feriado: Feriado de prueba/);

  assert.equal(await weather.answerDirect('abre Discord', { place: 'Madrid' }), null);
});

test('weather fallback still works when the LLM path would throw', async () => {
  const weather = createWeather({
    now: () => Date.parse('2026-11-08T18:00:00.000Z'),
    fetchImpl: mockFetch([
      ['geocoding-api.open-meteo.com', GEO],
      ['api.open-meteo.com', FORECAST],
      ['date.nager.at', HOLIDAYS],
    ]),
  });
  // Primary path feeds facts via temporalExtras; answerDirect remains the offline fallback.
  const snippet = await weather.contextSnippet({
    place: 'Madrid',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(snippet, /en carácter/i);
  const fallback = await weather.answerDirect('¿va a llover hoy?', {
    place: 'Madrid',
    timeZone: 'Europe/Madrid',
    at: new Date('2026-11-08T18:00:00.000Z'),
  });
  assert.match(fallback, /lluvia/i);

  const fs = require('node:fs');
  const path = require('node:path');
  const main = require('./main-source');
  assert.match(main, /weatherFallbackLine/);
  assert.match(main, /outcome\?\.outcome === 'failed'/);
  assert.match(main, /temporalExtras/);
  // Direct short-circuit removed from chat:send; fallback helper only.
  const chatSend = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'turn.js'), 'utf8');
  assert.match(chatSend, /weatherFallbackLine/);
  assert.match(chatSend, /mayWeatherFallback/);
  assert.match(chatSend, /if \(!mayWeatherFallback\) getOverlay\(\)\?\.webContents\.send\('chat:error'/);
  assert.doesNotMatch(chatSend, /weather\.answerDirect\(/);
});

test('weather cache avoids a second network hit within the TTL', async () => {
  let hits = 0;
  const weather = createWeather({
    now: () => 1000,
    fetchImpl: async (url) => {
      hits += 1;
      const href = String(url);
      if (href.includes('geocoding')) return { ok: true, json: async () => GEO };
      if (href.includes('forecast')) return { ok: true, json: async () => FORECAST };
      if (href.includes('nager')) return { ok: true, json: async () => HOLIDAYS };
      return { ok: false, status: 404, json: async () => null };
    },
  });
  await weather.contextSnippet({ place: 'Madrid', timeZone: 'Europe/Madrid' });
  const first = hits;
  await weather.contextSnippet({ place: 'Madrid', timeZone: 'Europe/Madrid' });
  assert.equal(hits, first);
});

test('no city by default, and an empty city gives no location', async () => {
  const { DEFAULTS } = require('../src/main/config');
  assert.equal(DEFAULTS.weatherPlace, '');

  let hits = 0;
  const weather = createWeather({
    fetchImpl: async () => { hits += 1; return { ok: false, status: 404, json: async () => null }; },
  });
  assert.equal(await weather.contextSnippet({ place: '' }), '');
  assert.deepEqual(await weather.resolvePlace(''), { ok: true, label: '' });
  assert.equal(hits, 0); // nothing to geocode: no location, no request
});

test('menu exposes the city field next to the time zone', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const menu = require('./menu-source');
  assert.match(menu, /m\.city/);
  assert.match(menu, /weather-place/);
  assert.match(menu, /cityNotFound/);
  assert.match(menu, /m\.cityPh/);
  assert.match(menu, /m\.cityEmpty/);
  assert.doesNotMatch(menu, /San José|San Jose/);
  const main = require('./main-source');
  assert.match(main, /case 'weather-place'/);
  assert.match(main, /resolvePlace/);
  assert.match(main, /temporalExtras/);
});
