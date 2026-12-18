import { closeOptions } from './widgets.js';
import { textInput } from './widgets.js';
import { fillUi } from '../ui-labels.js';

export function renderView(menu, state, ctx) {
  const { body, build, section, action, selector, u } = ctx;
  const a = u.menu.apps;
  const c = u.common;
    const list = state.apps || [];
    action(a.back, {
      onClick: () => {
        menu.view = 'main';
        menu.resetApps();
        menu.render(state);
      },
    });

    section('APPS', 'apps');
    const items = build('div', 'appmenu__apps-list');
    if (!list.length) items.append(build('span', 'appmenu__meta', a.empty));
    for (const app of list) {
      const open = menu.appOpen === app.name;
      const row = build('button', 'appmenu__row appmenu__row--action appmenu__app');
      row.type = 'button';
      row.append(build('span', 'appmenu__label', app.name), build('span', 'appmenu__meta', app.typeLabel.toUpperCase()));
      const mark = build('span', 'appmenu__chevron', '›');
      if (open) mark.classList.add('is-open');
      row.append(mark);
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.appOpen = open ? null : app.name;
        menu.appDelete = null;
        menu.appNote = '';
        menu.rerender();
      });
      items.append(row);
      items.append(build('div', 'appmenu__hint appmenu__app-aliases', app.aliases.length ? `${a.alias}: ${app.aliases.join(', ')}` : a.noAlias));
      if (open) items.append(appEditor(menu, app, ctx));
    }
    body.append(items);

    section(a.addSection, 'apps-add');
    action(a.pickProgram, {
      value: a.pickProgramVal,
      onClick: async () => {
        const res = await menu.host.menuAction({ id: 'apps-pick-program' }).catch(() => ({ ok: false, message: c.fail }));
        menu.appNote = res?.ok ? fillUi(a.added, { name: res.name }) : res?.message || '';
        await menu.refresh();
      },
    });
    action(a.pickFolder, {
      value: a.pickFolderVal,
      onClick: async () => {
        const res = await menu.host.menuAction({ id: 'apps-pick-folder-file' }).catch(() => ({ ok: false, message: c.fail }));
        menu.appNote = res?.ok ? fillUi(a.added, { name: res.name }) : res?.message || '';
        await menu.refresh();
      },
    });
    action(a.addLink, {
      value: a.linkBadge,
      chevron: 'link',
      onClick: () => {
        menu.linkForm = !menu.linkForm;
        menu.appNote = '';
        menu.rerender();
      },
    });
    if (menu.linkForm) body.append(linkEditor(menu, build, u));
    if (menu.appNote) body.append(build('div', 'appmenu__hint appmenu__app-note', menu.appNote));

    foundView(menu, state, ctx);

    section(a.testSection, 'apps-test');
    const test = build('div', 'appmenu__fix appmenu__apps-test');
    const input = textInput(menu, build, menu.testText, a.testPh, 80);
    const result = build('div', 'appmenu__hint', menu.testResult || a.testHint);
    let timer = null;
    const check = async () => {
      menu.testText = input.value;
      const res = await menu.host.menuAction({ id: 'apps-test', value: input.value }).catch(() => null);
      menu.testResult = res?.text || '';
      result.textContent = menu.testResult || a.testHint;
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(check, 250);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    });
    test.append(input, result);
    body.append(test);
  }

  // What her scan found on this PC that isn't in the table: filter, add one, scan again.

export function foundView(menu, state, ctx) {
  const { body, build, section, action, u } = ctx;
  const a = u.menu.apps;
    const found = state.found || { items: [] };
    const items = found.items || [];
    section(a.foundSection, 'apps-found');
    const busy = menu.scanning || found.scanning;
    action(a.rescan, {
      value: busy ? a.scanning : found.at ? `${a.agoPrefix}${since(found.at, u)}` : a.never,
      onClick: async () => {
        if (menu.scanning) return;
        menu.scanning = true;
        menu.foundNote = '';
        menu.rerender();
        const res = await menu.host.menuAction({ id: 'apps-rescan' }).catch(() => ({ ok: false, message: u.common.fail }));
        menu.scanning = false;
        const c = res?.counts;
        menu.foundNote = res?.ok && c ? `STEAM ${c.steam} · EPIC ${c.epic} · GOG ${c.gog} · ${a.startCount} ${c.start}` : res?.message || '';
        await menu.refresh();
      },
    });
    if (menu.foundNote) body.append(build('div', 'appmenu__hint appmenu__app-note', menu.foundNote));
    if (!items.length) {
      body.append(build('div', 'appmenu__hint', busy ? a.scanBusy : a.scanEmpty));
      return;
    }
    const wrap = build('div', 'appmenu__fix appmenu__found');
    const input = textInput(menu, build, menu.foundFilter, fillUi(a.filterPh, { n: items.length }), 40);
    const list = build('div', 'appmenu__apps-list appmenu__found-list');
    const show = () => {
      const q = menu.foundFilter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
      const hits = items.filter((it) => !q || `${it.name} ${it.sourceLabel}`.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(q));
      const rows = [];
      for (const it of hits.slice(0, 80)) {
        const open = menu.foundOpen === it.name;
        const row = build('button', 'appmenu__row appmenu__row--action appmenu__app');
        row.type = 'button';
        row.append(build('span', 'appmenu__label', it.name), build('span', `appmenu__meta appmenu__tag appmenu__tag--${it.source}`, `[${it.sourceLabel}]`));
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          menu.foundOpen = open ? null : it.name;
          show();
        });
        rows.push(row);
        if (open) {
          const panel = build('div', 'appmenu__fix appmenu__app-edit');
          panel.append(build('div', 'appmenu__hint appmenu__app-target', `${it.typeLabel}: ${it.target}`));
          const actions = build('div', 'appmenu__fix-actions');
          const add = build('button', 'appmenu__toggle-btn appmenu__fix-save is-active', a.addToApps);
          add.type = 'button';
          add.dataset.state = 'on';
          add.addEventListener('click', async (e) => {
            e.stopPropagation();
            const res = await menu.host.menuAction({ id: 'apps-promote', value: it.name }).catch(() => ({ ok: false, message: u.common.fail }));
            menu.appNote = res?.ok ? fillUi(a.added, { name: res.name }) : res?.message || u.common.fail;
            menu.foundOpen = null;
            await menu.refresh();
          });
          actions.append(add);
          panel.append(actions);
          rows.push(panel);
        }
      }
      if (!hits.length) rows.push(build('div', 'appmenu__hint', a.noFilterHits));
      if (hits.length > 80) rows.push(build('div', 'appmenu__hint', fillUi(a.moreHits, { n: hits.length - 80 })));
      list.replaceChildren(...rows);
    };
    input.addEventListener('input', () => {
      menu.foundFilter = input.value;
      show();
    });
    show();
    wrap.append(input, list);
    body.append(wrap);
  }

  // "5 MIN", "3 H", "2 DÍAS"

export function since(at, u) {
    const a = u?.menu?.apps || {};
    const min = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (min < 60) return fillUi(a.agoMin || '{n} MIN', { n: min });
    const h = Math.round(min / 60);
    return h < 48 ? fillUi(a.agoH || '{n} H', { n: h }) : fillUi(a.agoDays || '{n} DÍAS', { n: Math.round(h / 24) });
  }

  // Mirrors reminders.formatDateTimeLocal / parseDateTimeLocal (renderer cannot require main).
  // Always 24h clock for the native datetime-local value; spoken/list labels use cfg.timeFormat.

export function appEditor(menu, app, ctx) {
  const { build, selector, u } = ctx;
  const a = u.menu.apps;
  const c = u.common;
    const panel = build('div', 'appmenu__fix appmenu__app-edit');
    panel.append(build('div', 'appmenu__hint appmenu__app-target', app.target));
    const field = build('label', 'appmenu__fix-field');
    const aliases = textInput(menu, build, app.aliases.join(', '), a.aliasPh, 200);
    field.append(build('span', 'appmenu__fix-label', a.aliasLabel), aliases);
    panel.append(field);
    let close = app.close;
    if (app.windows === 'explorer') {
      panel.append(build('div', 'appmenu__hint', a.closeExplorer));
    } else if (app.processes.length || app.dir || app.title) {
      // the selector helper appends to the menu body: build it into this panel instead
      const holder = build('div');
      selector(a.closeLabel, {
        options: closeOptions(u),
        current: close,
        onChange: (id) => {
          close = id;
          saveApp(menu, app, aliases.value, close, u);
        },
      }, holder);
      panel.append(...holder.childNodes);
      const what = app.processes.length ? fillUi(a.whatProcess, { value: app.processes.join(', ') })
        : app.dir ? fillUi(a.whatDir, { value: app.dir }) : fillUi(a.whatWindow, { value: app.title });
      panel.append(build('div', 'appmenu__hint', what));
    } else {
      panel.append(build('div', 'appmenu__hint', a.closeNone));
    }
    const actions = build('div', 'appmenu__fix-actions');
    const del = build('button', 'appmenu__toggle-btn appmenu__app-delete', menu.appDelete === app.name ? c.confirm : a.deleteBtn);
    del.type = 'button';
    if (menu.appDelete === app.name) del.classList.add('is-danger');
    del.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (menu.appDelete !== app.name) {
        menu.appDelete = app.name;
        menu.rerender();
        return;
      }
      await menu.host.menuAction({ id: 'apps-remove', value: app.name });
      menu.appOpen = null;
      menu.appDelete = null;
      menu.appNote = fillUi(a.removed, { name: app.name });
      await menu.refresh();
    });
    const save = build('button', 'appmenu__toggle-btn appmenu__fix-save is-active', c.save);
    save.type = 'button';
    save.dataset.state = 'on';
    save.addEventListener('click', (e) => {
      e.stopPropagation();
      saveApp(menu, app, aliases.value, close, u);
    });
    aliases.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveApp(menu, app, aliases.value, close, u);
      }
    });
    actions.append(del, save);
    panel.append(actions);
    return panel;
  }


export async function saveApp(menu, app, aliases, close, u) {
    const a = u?.menu?.apps;
    const c = u?.common;
    const res = await menu.host.menuAction({ id: 'apps-update', value: { name: app.name, aliases, close } })
      .catch(() => ({ ok: false, message: c?.fail }));
    menu.appNote = res?.ok ? fillUi(a.saved, { name: app.name }) : res?.message || c?.fail;
    await menu.refresh();
  }


export function linkEditor(menu, build, u) {
    const a = u.menu.apps;
    const c = u.common;
    const panel = build('div', 'appmenu__fix');
    const field = (label, placeholder) => {
      const wrap = build('label', 'appmenu__fix-field');
      const input = textInput(menu, build, '', placeholder, label === a.urlField ? 300 : 40);
      wrap.append(build('span', 'appmenu__fix-label', label), input);
      panel.append(wrap);
      return input;
    };
    const name = field(a.nameField, a.namePh);
    const url = field(a.urlField, a.urlPh);
    const save = async () => {
      if (!name.value.trim()) return name.focus();
      if (!url.value.trim()) return url.focus();
      const res = await menu.host.menuAction({ id: 'apps-add-link', value: { name: name.value, url: url.value } })
        .catch(() => ({ ok: false, message: c.fail }));
      menu.appNote = res?.ok ? fillUi(a.added, { name: res.name }) : res?.message || c.fail;
      if (res?.ok) menu.linkForm = false;
      return menu.refresh();
    };
    for (const input of [name, url]) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          save();
        }
      });
    }
    const actions = build('div', 'appmenu__fix-actions');
    const btn = build('button', 'appmenu__toggle-btn appmenu__fix-save is-active', a.addBtn);
    btn.type = 'button';
    btn.dataset.state = 'on';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      save();
    });
    actions.append(btn);
    panel.append(actions);
    requestAnimationFrame(() => name.focus());
    return panel;
  }


export function renderAppsEntry(menu, state, ctx) {
  const { section, action, u } = ctx;
  const a = u.menu.apps;
      section('APPS', 'apps', 'apps');
      action(a.myApps, {
        value: fillUi(a.appsCount, { n: (state.apps || []).length }),
        chevron: 'apps',
        onClick: () => {
          menu.view = 'apps';
          menu.resetApps();
          menu.render(state);
        },
      });

}
