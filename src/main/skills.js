'use strict';

// Per-skill switches (config.skills). Off = its local matcher / watcher is skipped and its
// instructions leave the LLM prompt. Only an explicit `false` turns a skill off.

const SKILLS = ['music', 'reminders', 'pcActions', 'quickSearch', 'screen', 'pcSense'];

function normalizeSkills(raw) {
  return Object.fromEntries(SKILLS.map((key) => [key, raw?.[key] !== false]));
}

const skillOn = (cfg, key) => cfg?.skills?.[key] !== false;

module.exports = { SKILLS, normalizeSkills, skillOn };
