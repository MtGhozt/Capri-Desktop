import { timeZoneOptions, validTimeZone, resolvedTimeZone, textInput } from './widgets.js';
import { fillUi } from '../ui-labels.js';

export function render(menu, state, ctx) {
  const { cfg } = state;
  const { section, action, toggle, selector, body, build, u } = ctx;
  const m = u.menu.comportamiento;
  const yn = [u.common.no, u.common.yes];
  document.documentElement.lang = state.lang === 'en' ? 'en' : 'es';

  // CLIPS (lives under Comportamiento: no separate sidebar tab)
  section(m.clipsSection, 'behavior');
  const clipNvidia = state.clips?.nvidia !== false;
  action(m.saveClip, {
    setting: 'behavior',
    hotkey: state.clips?.hotkey || (clipNvidia ? 'Alt+F10' : 'Win+Alt+G'),
    value: clipNvidia ? '' : m.clipXbox,
    help: 'clip',
    onClick: () => menu.act('clip-save'),
  });
  action(m.clipsFolder, {
    setting: 'behavior',
    value: state.clips.folder,
    onClick: () => menu.act('clips-dir'),
  });

  // COMPORTAMIENTO
  section(m.behaviorSection, 'behavior');
  const langSetting = state.langSetting === 'es' || state.langSetting === 'en' ? state.langSetting : 'auto';
  selector(state.labels?.lang || m.lang, {
    setting: 'behavior',
    options: [
      { id: 'auto', label: m.langAuto },
      { id: 'es', label: m.langEs },
      { id: 'en', label: m.langEn },
    ],
    current: langSetting,
    onChange: (id) => menu.act('lang', id),
  });
  const nameRow = build('div', 'appmenu__row appmenu__name-row');
  nameRow.dataset.setting = 'behavior';
  nameRow.append(build('span', 'appmenu__label', m.userName));
  const nameInput = textInput(menu, build, cfg.userName || '', u.menu.vozPanel.namePh, 24);
  nameInput.addEventListener('change', () => menu.act('user-name', nameInput.value.trim()));
  nameRow.append(nameInput);
  body.append(nameRow);
  const zone = resolvedTimeZone(cfg.timeZone);
  const hour12 = String(cfg.timeFormat || '24h') === '12h';
  selector(m.tz, {
    setting: 'behavior',
    options: timeZoneOptions(state.lang),
    current: validTimeZone(cfg.timeZone),
    onChange: (id) => menu.act('time-zone', id),
  });
  selector(m.timeFormat, {
    setting: 'behavior',
    options: [
      { id: '24h', label: '24 H' },
      { id: '12h', label: '12 H' },
    ],
    current: hour12 ? '12h' : '24h',
    onChange: (id) => menu.act('time-format', id),
  });
  const zoneNow = build('div', 'appmenu__hint', `${new Intl.DateTimeFormat(state.lang === 'en' ? 'en' : 'es', {
    timeZone: zone, weekday: 'long', day: 'numeric', month: 'long',
    hour: '2-digit', minute: '2-digit', hour12,
  }).format(new Date())} · ${zone}`);
  zoneNow.dataset.setting = 'behavior';
  body.append(zoneNow);
  const placeRow = build('div', 'appmenu__row appmenu__name-row');
  placeRow.dataset.setting = 'behavior';
  placeRow.append(build('span', 'appmenu__label', m.city));
  const placeInput = textInput(menu, build, cfg.weatherPlace || '', m.cityPh, 80);
  placeInput.addEventListener('change', () => menu.act('weather-place', placeInput.value.trim()));
  placeRow.append(placeInput);
  body.append(placeRow);
  const placeHint = build('div', 'appmenu__hint', menu.placeNote
    || m.cityEmpty);
  placeHint.dataset.setting = 'behavior';
  if (menu.placeNote) placeHint.classList.add('is-place-resolved');
  body.append(placeHint);
  toggle(m.startup, {
    setting: 'behavior',
    on: Boolean(state.login),
    labels: yn,
    onChange: (on) => menu.act('startup', on),
  });
  toggle(m.deskShortcut, {
    setting: 'behavior',
    on: Boolean(state.deskShortcut),
    labels: yn,
    onChange: (on) => menu.act('desktop-shortcut', on),
  });
  const playMode = cfg.gaming?.mode === 'comment' ? 'comment' : 'quiet';
  selector(m.gaming, {
    setting: 'behavior',
    help: 'gaming',
    options: [
      { id: 'quiet', label: m.gamingQuiet },
      { id: 'comment', label: m.gamingComment },
    ],
    current: playMode,
    onChange: (id) => menu.act('gaming-play', id),
  });
  if (menu.gamePlayNote) {
    const warn = build('div', 'appmenu__hint', menu.gamePlayNote);
    warn.dataset.setting = 'behavior';
    body.append(warn);
  }

  // REGLAS POR APP
  section(m.appRulesSection, 'app-rules');
  const rulesHint = build('div', 'appmenu__hint', m.appRulesHint);
  rulesHint.dataset.setting = 'app-rules';
  body.append(rulesHint);
  const ruleBar = build('div', 'appmenu__rule-actions');
  ruleBar.dataset.setting = 'app-rules';
  const pickBtn = build('button', 'appmenu__toggle-btn appmenu__rule-add', m.appRulesPick);
  pickBtn.type = 'button';
  pickBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.act('app-rule-pick');
  });
  ruleBar.append(pickBtn);
  const fgKey = cfg.presenceFg?.key || cfg.gaming?.fgKey || '';
  if (fgKey) {
    const addFgBtn = build('button', 'appmenu__toggle-btn appmenu__rule-add', fillUi(m.appRulesAddCurrent, { name: fgKey }));
    addFgBtn.type = 'button';
    addFgBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.act('app-rule-save', { exe: fgKey, action: 'hide', when: 'maximized' });
    });
    ruleBar.append(addFgBtn);
  }
  body.append(ruleBar);
  if (!fgKey) {
    const noFg = build('div', 'appmenu__hint', m.appRulesNoCurrent);
    noFg.dataset.setting = 'app-rules';
    body.append(noFg);
  }
  const ruleToggle = (options, current, onPick) => {
    const group = build('div', 'appmenu__toggle');
    for (const [id, text] of options) {
      const pressed = id === current;
      const btn = build('button', 'appmenu__toggle-btn', text);
      btn.type = 'button';
      btn.dataset.state = 'on';
      btn.classList.toggle('is-active', pressed);
      btn.setAttribute('aria-pressed', String(pressed));
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onPick(id);
      });
      group.append(btn);
    }
    return group;
  };
  const rules = Array.isArray(cfg.appRules) ? cfg.appRules : [];
  if (!rules.length) {
    const empty = build('div', 'appmenu__hint', m.appRulesEmpty);
    empty.dataset.setting = 'app-rules';
    body.append(empty);
  }
  for (const rule of rules) {
    const card = build('div', 'appmenu__rule-card');
    card.dataset.setting = 'app-rules';
    const head = build('div', 'appmenu__rule-head');
    const label = rule.name && rule.name.toLowerCase() !== rule.exe.replace(/\.exe$/i, '')
      ? `${rule.name} (${rule.exe})`
      : rule.exe;
    const title = build('span', 'appmenu__label', label);
    title.title = rule.exe;
    head.append(title, ruleToggle(
      [['show', m.appRuleShow], ['hide', m.appRuleHide], ['sleep', m.appRuleSleep]],
      rule.action,
      (act) => menu.act('app-rule-save', { ...rule, action: act }),
    ));
    const foot = build('div', 'appmenu__rule-foot');
    const del = build('button', 'appmenu__toggle-btn appmenu__danger', m.appRuleDelete);
    del.type = 'button';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.act('app-rule-remove', rule.exe);
    });
    foot.append(ruleToggle(
      [['any', m.appRuleAny], ['maximized', m.appRuleMax]],
      rule.when,
      (when) => menu.act('app-rule-save', { ...rule, when }),
    ), del);
    card.append(head, foot);
    body.append(card);
  }
}

export function renderTail(menu, state, ctx) {
  const { cfg } = state;
  const { toggle, action, body, build, u } = ctx;
  const m = u.menu.comportamiento;
  const yn = [u.common.no, u.common.yes];

  toggle(m.comments, {
    setting: 'behavior',
    on: cfg.comments?.enabled !== false,
    labels: yn,
    onChange: (on) => menu.act('comments', on),
  });
  const commentFrequency = build('div', 'appmenu__row appmenu__comment-frequency');
  commentFrequency.dataset.setting = 'behavior';
  commentFrequency.append(build('span', 'appmenu__label', m.commentFreq));
  for (const [key, fallback] of [['minMinutes', 20], ['maxMinutes', 40]]) {
    const input = build('input', 'appmenu__input');
    input.type = 'number';
    input.min = '1';
    input.max = '1440';
    input.value = String(cfg.comments?.[key] ?? fallback);
    input.title = key === 'minMinutes' ? m.minMin : m.maxMin;
    input.addEventListener('change', () => menu.act('comments-range', {
      [key]: Math.max(1, Math.min(1440, Number(input.value) || fallback)),
    }));
    commentFrequency.append(input);
  }
  body.append(commentFrequency);
  toggle(m.greetings, {
    setting: 'behavior',
    on: cfg.behavior?.greetings !== false,
    labels: yn,
    onChange: (on) => menu.act('greetings', on),
  });
  toggle(m.unlockGreeting, {
    setting: 'behavior',
    on: cfg.behavior?.unlockGreeting !== false,
    labels: yn,
    onChange: (on) => menu.act('unlock-greeting', on),
  });
  toggle(m.caresses, {
    setting: 'behavior',
    on: cfg.behavior?.caresses !== false,
    labels: yn,
    onChange: (on) => menu.act('caresses', on),
  });
  toggle(m.musicDance, {
    setting: 'behavior',
    on: cfg.behavior?.musicDance !== false,
    labels: yn,
    onChange: (on) => menu.act('music-dance', on),
  });
  toggle(m.healthBreaks, {
    setting: 'behavior',
    on: cfg.behavior?.healthBreaks !== false,
    labels: yn,
    onChange: (on) => menu.act('health-breaks', on),
  });
  const healthHint = build('div', 'appmenu__hint', m.healthBreaksHint);
  healthHint.dataset.setting = 'behavior';
  body.append(healthHint);
  const skillsHint = build('div', 'appmenu__hint', m.skillsHint);
  skillsHint.dataset.setting = 'behavior';
  body.append(skillsHint);
  for (const [key, label] of m.skills) {
    toggle(label, {
      setting: 'behavior',
      on: cfg.skills?.[key] !== false,
      labels: yn,
      onChange: (on) => menu.act('skill', { key, on }),
    });
  }
  action(m.recommendProfile, {
    setting: 'behavior',
    onClick: () => menu.act('recommend-profile'),
  });
}