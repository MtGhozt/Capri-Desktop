'use strict';

// pickLine / fillLine use lines-es or lines-en from config lang (see lang.js).

const { app } = require('electron');
const config = require('./config');
const { resolveLang, systemLanguages } = require('./lang');
const es = require('./lines-es');
const en = require('./lines-en');

const AVOID = es.AVOID;

function resolvedLang() {
  const canLoad = app && typeof app.getPath === 'function';
  const preferred = canLoad ? systemLanguages(app) : [];
  const setting = canLoad ? config.load().lang : 'auto';
  return resolveLang(setting, preferred);
}

function bundle() {
  return resolvedLang() === 'en' ? en : es;
}

function pickLine(kind, random = Math.random) {
  return bundle().pickLine(kind, random);
}

function fillLine(line, values = {}) {
  return es.fillLine(line, values);
}

function resetLines() {
  es.resetLines();
  en.resetLines();
}

module.exports = { AVOID, pickLine, fillLine, resetLines };