import { fillUi } from '../ui-labels.js';

export async function saveShortcut(menu, id, keys, u) {
  let result;
  try {
    result = await menu.host.menuAction({ id: 'shortcut-set', value: { id, ...keys } });
  } catch {
    result = { ok: false, message: u.menu.atajos.saveFail };
  }
  menu.capturingId = null;
  const note = result?.ok ? fillUi(u.menu.atajos.saved, { accel: result.accel }) : result?.message || u.menu.atajos.badCombo;
  if (id === 'talk') menu.talkNote = note;
  menu.shortcutNote = note;
  await menu.refresh();
}

export function shortcutRow(menu, s, build, kbd, u) {
  const t = u.menu.atajos;
  const c = u.common;
  const cap = u.menu.voz;
  const wrap = build('div', 'appmenu__talkkey');
  wrap.dataset.setting = 'shortcuts';
  const row = build('button', 'appmenu__row appmenu__row--action appmenu__shortcut-row');
  row.type = 'button';
  row.append(build('span', 'appmenu__label', s.label));
  const capturing = menu.capturingId === s.id;
  if (capturing) row.append(build('span', 'appmenu__meta appmenu__capture', c.capture));
  else if (s.accel) row.append(kbd(s.accel));
  else row.append(build('kbd', 'appmenu__kbd appmenu__kbd--empty', '—'));
  row.append(build('span', 'appmenu__meta appmenu__shortcut-action', capturing ? 'ESC' : c.change));
  row.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.capturingId = capturing ? null : s.id;
    menu.shortcutNote = '';
    menu.rerender();
  });
  wrap.append(row);
  if (capturing) wrap.append(build('div', 'appmenu__hint', cap.captureHint));
  else if (!s.active) wrap.append(build('div', 'appmenu__hint', cap.captureFail));
  return wrap;
}

export function render(menu, state, ctx) {
  const { section, action, body, build, kbd, u } = ctx;
  const t = u.menu.atajos;

  section(t.section, 'shortcuts');
  for (const s of state.shortcuts || []) body.append(shortcutRow(menu, s, build, kbd, u));
  if (menu.shortcutNote) {
    const note = build('div', 'appmenu__hint', menu.shortcutNote);
    note.dataset.setting = 'shortcuts';
    body.append(note);
  }
  action(t.openConfig, {
    setting: 'shortcuts',
    value: t.edit,
    sub: true,
    onClick: () => menu.act('shortcuts-file'),
  });
}