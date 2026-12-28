import { fillUi, pickUi } from '../ui-labels.js';

export function aboutPanel(menu, state, { build }) {
  const wrap = build('div', 'appmenu__brain');
  wrap.dataset.setting = 'about';
  const about = state.about || { name: 'Capri', version: '?', author: 'MtGhozt', community: [], dev: [], donate: [], other: [] };
  const updates = state.updates || { enabled: true };
  const ab = pickUi(state?.lang).menu.about;

  const head = build('div', 'appmenu__brain-card');
  const icon = document.createElement('img');
  icon.src = about.icon || '../../assets/icons/capri.png';
  icon.alt = 'Capri';
  icon.width = 64;
  icon.height = 64;
  icon.style.imageRendering = 'auto';
  head.append(icon);
  head.append(build('div', 'appmenu__brain-card-title', `${about.name} v${about.version}`));
  head.append(build('div', 'appmenu__hint', `${pickUi(state?.lang).common.author}: ${about.author}`));
  wrap.append(head);

  const upd = build('div', 'appmenu__brain-card appmenu__upd-card');
  const updHead = build('div', 'appmenu__upd-head');
  updHead.append(build('div', 'appmenu__brain-card-title', ab.updates));
  const avail = updates.available || null;
  const verText = avail
    ? `v${about.version} → v${avail.version}`
    : fillUi(ab.currentVer, { version: about.version });
  updHead.append(build('span', `appmenu__upd-ver${avail ? ' is-avail' : ''}`, verText));
  upd.append(updHead);

  const phase = updates.phase || 'idle';
  const pct = Math.max(0, Math.min(100, Math.round(Number(updates.percent) || 0)));
  const activePhase = Boolean(updates.busy) || phase === 'downloading' || phase === 'verifying' || phase === 'installing';
  let statusText = ab.statusIdle;
  let statusClass = '';
  if (menu.updateChecking) {
    statusText = ab.statusChecking;
  } else if (phase === 'verifying') {
    statusText = updates.text || ab.statusVerifying;
  } else if (phase === 'installing') {
    statusText = updates.text || ab.statusInstalling;
  } else if (updates.busy || phase === 'downloading') {
    statusText = updates.text || `${ab.updating} ${pct}%`;
  } else if (updates.failed || phase === 'error') {
    statusText = updates.text || ab.updateFail;
    statusClass = ' is-bad';
  } else if (avail) {
    statusText = fillUi(ab.statusAvailable, { version: avail.version });
    statusClass = ' is-ok';
  } else if (updates.checked || updates.lastCheck) {
    statusText = fillUi(ab.statusUpToDate, { version: about.version });
    statusClass = ' is-ok';
  }
  upd.append(build('div', `appmenu__upd-status${statusClass}`, statusText));

  const controls = build('div', 'appmenu__upd-actions');
  const checkBtn = build('button', 'appmenu__toggle-btn', menu.updateChecking ? ab.statusChecking : ab.checkNow);
  checkBtn.type = 'button';
  checkBtn.disabled = Boolean(menu.updateChecking || updates.busy);
  checkBtn.addEventListener('mousedown', (e) => e.preventDefault());
  checkBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation();
    menu.updateChecking = true;
    menu.render(menu.lastState);
    try {
      const res = await menu.host.menuAction({ id: 'check-updates' }).catch(() => null);
      if (res?.message) menu.probeNote = res.message;
    } finally {
      menu.updateChecking = false;
      await menu.refresh();
    }
  });
  controls.append(checkBtn);

  const toggle = build('button', `appmenu__toggle-btn${updates.enabled !== false ? ' is-active' : ''}`,
    updates.enabled !== false ? ab.checkOpenYes : ab.checkOpenNo);
  toggle.type = 'button';
  if (updates.enabled !== false) toggle.dataset.state = 'on';
  toggle.addEventListener('click', async (e) => {
    e.stopPropagation();
    await menu.host.menuAction({ id: 'updates-enabled', value: updates.enabled === false });
    await menu.refresh();
  });
  controls.append(toggle);
  upd.append(controls);

  if (activePhase) {
    const bar = build('div', `appmenu__upd-bar${phase === 'verifying' || phase === 'installing' ? ' is-verifying' : ''}`);
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(pct));
    const fill = build('span', 'appmenu__upd-bar-fill');
    fill.style.width = `${pct}%`;
    bar.append(fill);
    upd.append(bar);
  }

  if (avail) {
    const notesWrap = build('div', 'appmenu__upd-notes-wrap');
    notesWrap.append(build('div', 'appmenu__upd-notes-title', ab.notesTitle));
    const notes = build('div', 'appmenu__upd-notes');
    notes.textContent = avail.body || ab.noNotes;
    notesWrap.append(notes);
    upd.append(notesWrap);

    const actions = build('div', 'appmenu__upd-actions');
    const now = build('button', 'appmenu__toggle-btn is-active', updates.busy ? ab.updating : ab.updateRestart);
    now.type = 'button';
    now.dataset.state = 'on';
    now.disabled = Boolean(updates.busy);
    now.addEventListener('click', async (e) => {
      e.stopPropagation();
      now.disabled = true;
      if (menu.lastState?.updates) {
        menu.lastState.updates = { ...menu.lastState.updates, busy: true, phase: 'downloading', percent: 0, failed: false };
        menu.render(menu.lastState);
      }
      const timer = setInterval(async () => {
        if (!menu.open) return;
        const s = await menu.host.menuAction({ id: 'update-status' }).catch(() => null);
        if (s && menu.lastState) {
          menu.lastState.updates = { ...menu.lastState.updates, ...s };
          if (s.text) menu.probeNote = s.text;
          if (menu.open) menu.render(menu.lastState);
        }
      }, 250);
      try {
        const res = await menu.host.menuAction({ id: 'update-install' }).catch(() => null);
        if (res?.message) menu.probeNote = res.message;
        else if (!res?.ok) menu.probeNote = ab.updateFail;
      } finally {
        clearInterval(timer);
        await menu.refresh();
      }
    });
    actions.append(now);
    const page = build('button', 'appmenu__toggle-btn', ab.releasePage);
    page.type = 'button';
    page.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.host.menuAction({ id: 'open-url', value: avail.url }).catch(() => {});
    });
    actions.append(page);
    upd.append(actions);
  }

  upd.append(build('div', 'appmenu__hint', ab.updHint));
  wrap.append(upd);

  const linkBtn = (item) => {
    const btn = build('button', 'appmenu__toggle-btn', item.label);
    btn.type = 'button';
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (item.url) {
        await menu.host.menuAction({ id: 'open-url', value: item.url }).catch(() => {});
        return;
      }
      if (item.action === 'check-updates') {
        const res = await menu.host.menuAction({ id: 'check-updates' }).catch(() => null);
        if (res?.message) menu.probeNote = res.message;
        await menu.refresh();
        return;
      }
      if (item.action === 'share-logs') {
        const res = await menu.host.menuAction({ id: 'share-logs' }).catch(() => null);
        if (res?.message) menu.probeNote = res.message;
        await menu.refresh();
        return;
      }
      if (item.action === 'open-log') {
        const res = await menu.host.menuAction({ id: 'open-log' }).catch(() => null);
        if (res?.message) menu.probeNote = res.message;
        await menu.refresh();
        return;
      }
      if (item.action === 'diagnose') {
        const res = await menu.host.menuAction({ id: 'diagnose' }).catch(() => null);
        menu.diag = res?.ok ? { lines: res.lines || [], text: res.text || '' } : null;
        menu.probeNote = res?.ok ? '' : ab.diagFail;
        await menu.refresh();
      }
    });
    return btn;
  };

  const block = (title, items) => {
    if (!items?.length) return;
    const card = build('div', 'appmenu__brain-card');
    card.append(build('div', 'appmenu__brain-card-title', title));
    const row = build('div', 'appmenu__brain-free-links');
    for (const item of items) row.append(linkBtn(item));
    card.append(row);
    wrap.append(card);
  };

  block(ab.community, about.community);
  block(ab.dev, about.dev);
  block(ab.donate, about.donate);
  block(ab.other, (about.other || []).filter((item) => item?.action !== 'check-updates'));

  if (menu.diag) {
    const card = build('div', 'appmenu__brain-card');
    card.append(build('div', 'appmenu__brain-card-title', ab.diag));
    for (const line of menu.diag.lines) card.append(build('div', 'appmenu__hint', line));
    const copy = build('button', 'appmenu__toggle-btn', ab.copyReport);
    copy.type = 'button';
    copy.addEventListener('mousedown', (e) => e.preventDefault());
    copy.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const res = await menu.host.menuAction({ id: 'diagnose-copy' }).catch(() => null);
      menu.probeNote = res?.message || ab.copyFail;
      await menu.refresh();
    });
    card.append(copy);
    wrap.append(card);
  }

  if (menu.probeNote) {
    wrap.append(build('div', 'appmenu__hint appmenu__brain-status', menu.probeNote));
  }
  return wrap;
}

export function render(menu, state, ctx) {
  const { section, body, build } = ctx;
  section(pickUi(state?.lang).menu.about.section, 'about');
  body.append(aboutPanel(menu, state, { build }));
}