import { voiceRefMissing } from '../util.js';
import { replyOptions } from './widgets.js';
import { fillUi } from '../ui-labels.js';

export function fixPanel(menu, hearing, build, u) {
    const v = u.menu.voz;
    const p = u.menu.vozPanel;
    const c = u.common;
    const panel = build('div', 'appmenu__fix');
    const last = String(hearing.lastHeard || '');
    const heardLine = build('div', 'appmenu__fix-last');
    heardLine.append(
      build('span', 'appmenu__meta', p.heardTag),
      build('span', 'appmenu__fix-said', last ? `«${last}»` : v.heardNothing),
    );
    const field = (label, value, placeholder) => {
      const wrap = build('label', 'appmenu__fix-field');
      const input = build('input', 'appmenu__input');
      input.type = 'text';
      input.value = value;
      input.placeholder = placeholder;
      input.maxLength = 60;
      input.spellcheck = false;
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          save();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          menu.onEscape();
        }
      });
      wrap.append(build('span', 'appmenu__fix-label', label), input);
      return { wrap, input };
    };
    const heard = field(v.heardField, last, v.heardPh);
    const meant = field(p.meant, '', p.meantPh);
    const saveBtn = build('button', 'appmenu__toggle-btn appmenu__fix-save is-active', c.save);
    saveBtn.type = 'button';
    saveBtn.dataset.state = 'on';
    const note = build('span', 'appmenu__meta', menu.fixNote);
    const save = async () => {
      const h = heard.input.value.trim();
      const m = meant.input.value.trim();
      if (!h || !m) {
        (h ? meant : heard).input.focus();
        return;
      }
      await menu.host.menuAction({ id: 'fix-add', value: { heard: h, meant: m } });
      menu.fixNote = c.saved;
      await menu.refresh();
    };
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      save();
    });
    const actions = build('div', 'appmenu__fix-actions');
    actions.append(note, saveBtn);
    panel.append(heardLine, heard.wrap, meant.wrap, actions);

    const list = build('div', 'appmenu__fix-list');
    if (!hearing.fixes.length) list.append(build('span', 'appmenu__meta', p.noFixes));
    for (const fix of hearing.fixes) {
      const row = build('div', 'appmenu__row appmenu__row--sub appmenu__fix-item');
      row.append(build('span', 'appmenu__label', `${fix.heard} → ${fix.meant}`));
      const drop = build('button', 'appmenu__arrow', '✕');
      drop.type = 'button';
      drop.title = p.deleteFix;
      drop.setAttribute('aria-label', fillUi(p.deleteFixAria, { heard: fix.heard }));
      drop.addEventListener('click', async (e) => {
        e.stopPropagation();
        await menu.host.menuAction({ id: 'fix-remove', value: fix.heard });
        menu.fixNote = c.deleted;
        await menu.refresh();
      });
      row.append(drop);
      list.append(row);
    }
    panel.append(list);
    // the field to type in: what you meant when she heard something, else what she heard
    const first = last ? meant.input : heard.input;
    requestAnimationFrame(() => first.focus());
    setTimeout(() => first.focus(), 80);
    return panel;
  }


export function sensitivityRow(menu, hearing, build, u) {
    const p = u.menu.vozPanel;
    const v = u.menu.voz;
    const wrap = build('div', 'appmenu__slider-wrap');
    const row = build('div', 'appmenu__row');
    const value = build('span', 'appmenu__meta appmenu__slider-value', `${hearing.sensitivity} %`);
    row.append(build('span', 'appmenu__label', p.sensitivity), value);
    const range = build('input', 'appmenu__slider');
    range.type = 'range';
    range.min = String(hearing.sensMin ?? 10);
    range.max = String(hearing.sensMax ?? 90);
    range.step = String(hearing.sensStep ?? 5);
    range.value = String(hearing.sensitivity ?? 20);
    range.setAttribute('aria-label', v.wakeSensAria);
    const paint = () => {
      const lo = Number(range.min);
      const pct = ((Number(range.value) - lo) / (Number(range.max) - lo)) * 100;
      range.style.setProperty('--fill', `${pct}%`);
      value.textContent = `${range.value} %`;
    };
    range.addEventListener('input', paint);
    range.addEventListener('change', () => {
      hearing.sensitivity = Number(range.value);
      menu.host.menuAction({ id: 'wake-sensitivity', value: Number(range.value) }).catch(() => {});
    });
    for (const type of ['mousedown', 'click']) range.addEventListener(type, (e) => e.stopPropagation());
    paint();
    const phrase = hearing.wakePhrase || 'hey Capri';
    wrap.append(row, range, build('div', 'appmenu__hint', fillUi(p.wakeHint, { phrase })));
    return wrap;
  }

  // Push to talk: the combo, and a way to change it (the next combo you press; Esc cancels).

export function talkKeyRow(menu, hearing, build, kbd, u) {
    const v = u.menu.voz;
    const p = u.menu.vozPanel;
    const c = u.common;
    const wrap = build('div', 'appmenu__talkkey');
    const row = build('button', 'appmenu__row appmenu__row--action');
    row.type = 'button';
    const talkLabel = build('span', 'appmenu__label appmenu__label--help');
    talkLabel.append(build('span', '', p.talkKey), menu.helpButton('talk'));
    row.append(talkLabel);
    if (menu.capturingId === 'talk') row.append(build('span', 'appmenu__meta appmenu__capture', c.capture));
    else if (hearing.talkHotkey) row.append(kbd(hearing.talkHotkey));
    row.append(build('span', 'appmenu__meta', menu.capturingId === 'talk' ? 'ESC' : c.change));
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.capturingId = menu.capturingId === 'talk' ? null : 'talk';
      menu.talkNote = '';
      menu.shortcutNote = '';
      menu.rerender();
    });
    wrap.append(row);
    const note = menu.capturingId === 'talk' ? v.captureHint
      : menu.talkNote || (hearing.talkActive ? '' : v.captureFail);
    if (note) wrap.append(build('div', 'appmenu__hint', note));
    return wrap;
  }

export function render(menu, state, ctx) {
  const { cfg } = state;
  const { section, toggle, selector, action, body, build, kbd, u } = ctx;
  const v = u.menu.voz;
  const p = u.menu.vozPanel;
  const c = u.common;
      section(p.audioSection, 'hearing');
      toggle(v.mic, { on: cfg.mic, labels: [c.muted, c.on], onChange: (on) => menu.act('mic', on) });
      const devices = [
        { id: null, label: p.defaultMic },
        ...(state.micDevices || []).map((d) => ({ id: d.id, label: d.name })),
      ];
      selector(p.inputDevice, {
        options: devices,
        current: cfg.micDevice,
        onChange: (id) => menu.act('mic-device', id),
      });
      selector(p.wakeLevel, {
        options: [
          { id: 'low', label: p.wakeLow },
          { id: 'normal', label: p.wakeNormal },
          { id: 'high', label: p.wakeHigh },
        ],
        current: String(cfg.wakeSensitivity || 'normal'),
        onChange: (id) => menu.act('wake-level', id),
        help: 'wake',
      });
      selector(p.reply, {
        options: replyOptions(u),
        current: String(cfg.replyMode || 'blips'),
        onChange: (id) => menu.act('reply-mode', id),
        help: 'voice',
      });
      const voice = cfg.voice || { dir: '', status: '' };
      action(p.voiceFolder, {
        help: 'voice',
        value: String(voice.dir || '').split(/[\\/]/).filter(Boolean).pop() || p.noFolder,
        onClick: async () => {
          const res = await menu.host.menuAction({ id: 'voice-dir' }).catch(() => ({ ok: false, message: c.fail }));
          menu.voiceNote = res?.message || '';
          await menu.refresh();
        },
      });
      const install = menu.voiceInstall || state.voiceInstall || {};
      const installBusy = Boolean(install.busy);
      const hasNvidia = Boolean(install.hasNvidia);
      const omniChecked = menu.voiceOmni == null ? hasNvidia : Boolean(menu.voiceOmni);
      const installRow = build('div', 'appmenu__voice-install');
      const installBtns = build('div', 'appmenu__voice-install-btns');
      const installed = Boolean(voice.installed || install.installed);
      const installBtn = build(
        'button',
        `appmenu__toggle-btn is-active${installBusy ? ' is-busy' : ''}`,
        installBusy ? p.installing
          : install.phase === 'error' ? p.retry
            : installed ? p.voiceOk
              : p.installVoice,
      );
      installBtn.type = 'button';
      installBtn.dataset.state = 'on';
      installBtn.disabled = installBusy;
      installBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        menu.voiceNote = '';
        menu.voiceInstall = { ...(menu.voiceInstall || {}), busy: true, phase: 'download', label: p.downloading, lines: [] };
        menu.render(menu.lastState);
        const res = await menu.host.menuAction({
          id: 'voice-install',
          value: { omniVoice: omniChecked },
        }).catch((err) => ({ ok: false, message: err?.message || c.fail }));
        menu.voiceNote = res?.message || (res?.ok ? p.voiceOk : '');
        if (res?.needPython) {
          menu.voiceInstall = {
            ...(menu.voiceInstall || {}),
            busy: false,
            phase: 'error',
            label: 'Error',
            needPython: true,
            error: res.message,
            lines: [res.message].filter(Boolean),
          };
        }
        await menu.refresh();
      });
      const cancelBtn = build('button', 'appmenu__toggle-btn', p.cancel);
      cancelBtn.type = 'button';
      cancelBtn.disabled = !installBusy;
      cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.host.menuAction({ id: 'voice-install-cancel' }).catch(() => {});
      });
      installBtns.append(installBtn, cancelBtn);
      if (installed && !installBusy) {
        const reinstall = build('button', 'appmenu__toggle-btn', p.reinstall);
        reinstall.type = 'button';
        reinstall.addEventListener('click', (e) => installBtn.click(e));
        installBtns.append(reinstall);
      }
      installRow.append(installBtns);
      if (!hasNvidia) {
        const omni = build('label', 'appmenu__voice-omni');
        const box = build('input', '');
        box.type = 'checkbox';
        box.checked = omniChecked;
        box.disabled = installBusy;
        box.addEventListener('change', () => {
          menu.voiceOmni = box.checked;
        });
        omni.append(box, document.createTextNode(p.omniCheck));
        installRow.append(omni);
      } else {
        installRow.append(build('div', 'appmenu__hint', p.omniDetected));
      }
      if (state.vcMissing || install.needVc) {
        const vcRow = build('div', 'appmenu__voice-install-btns');
        const vcBtn = build('button', 'appmenu__toggle-btn is-active', p.installVc);
        vcBtn.type = 'button';
        vcBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          menu.host.menuAction({ id: 'open-vc' }).catch(() => {});
        });
        vcRow.append(vcBtn);
        installRow.append(build('div', 'appmenu__hint', state.vcMessage || 'Falta Microsoft Visual C++ Redistributable (x64).'), vcRow);
      }
      if (install.needPython || (install.phase === 'error' && /Python 3\.11/i.test(String(install.error || menu.voiceNote || '')))) {
        const pyRow = build('div', 'appmenu__voice-install-btns');
        const pyBtn = build('button', 'appmenu__toggle-btn is-active', p.installPython);
        pyBtn.type = 'button';
        pyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          menu.host.menuAction({ id: 'open-python' }).catch(() => {});
        });
        pyRow.append(pyBtn);
        installRow.append(build('div', 'appmenu__hint', install.error || menu.voiceNote || 'Falta Python 3.11.'), pyRow);
      }
      if (install.label || installBusy) {
        const progress = build('div', 'appmenu__voice-progress');
        progress.append(build('div', 'appmenu__voice-progress-label', install.label || (installBusy ? p.downloading : '')));
        const bar = build('div', 'appmenu__voice-progress-bar');
        const fill = build('span');
        const pct = Number(install.progress);
        fill.style.width = Number.isFinite(pct)
          ? `${Math.max(0, Math.min(100, pct))}%`
          : install.phase === 'done' ? '100%' : install.phase === 'install' ? '70%' : '35%';
        bar.append(fill);
        progress.append(bar);
        installRow.append(progress);
      }
      if (Array.isArray(install.lines) && install.lines.length) {
        const detailsRow = build('div', 'appmenu__voice-install-btns');
        const details = build('button', 'appmenu__toggle-btn', menu.voiceDetails ? p.hideDetails : p.showDetails);
        details.type = 'button';
        details.addEventListener('click', (e) => {
          e.stopPropagation();
          menu.voiceDetails = !menu.voiceDetails;
          menu.render(menu.lastState);
        });
        detailsRow.append(details);
        if (menu.voiceDetails) {
          const copy = build('button', 'appmenu__toggle-btn', p.copyDetails);
          copy.type = 'button';
          copy.addEventListener('mousedown', (e) => e.preventDefault());
          copy.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
              await navigator.clipboard.writeText(install.lines.join('\n'));
              copy.textContent = c.copied;
              clearTimeout(copy.resetTimer);
              copy.resetTimer = setTimeout(() => { copy.textContent = p.copyDetails; }, 1600);
            } catch { /* no clipboard: the text below is selectable */ }
          });
          detailsRow.append(copy);
        }
        installRow.append(detailsRow);
        if (menu.voiceDetails) installRow.append(build('pre', 'appmenu__voice-log', install.lines.join('\n')));
      }
      body.append(installRow);
      const voiceSource = voice.source || voice.ttsSourceName
        || (String(voice.ttsRef || '').trim()
          ? fillUi(p.yourVoice, { file: String(voice.ttsRef).split(/[\\/]/).pop() }) : p.defaultVoice);
      body.append(build('div', 'appmenu__hint appmenu__voice-source', fillUi(p.activeVoice, { source: voiceSource })));
      if (voice.tts?.state === 'error') {
        body.append(build('div', 'appmenu__hint', v.httpsFail));
      } else if (voice.tts?.state === 'fallback') {
        body.append(build('div', 'appmenu__hint', v.kokoroHint));
      }
      if (menu.voiceRefForm) {
        const form = build('div', 'appmenu__voice-ref');
        form.append(build('div', 'appmenu__hint', p.refStep1));
        form.append(build('div', 'appmenu__hint', menu.pendingRefWav
          ? fillUi(p.refFile, { name: String(menu.pendingRefWav).split(/[\\/]/).pop() })
          : v.noAudio));
        form.append(build('div', 'appmenu__hint', p.refStep2));
        const transcript = build('textarea', 'appmenu__input appmenu__voice-text');
        transcript.rows = 3;
        transcript.placeholder = v.transcriptPh;
        transcript.value = menu.pendingRefText || '';
        transcript.maxLength = 500;
        transcript.spellcheck = true;
        const missing = build('div', 'appmenu__hint appmenu__voice-missing');
        let saveRef;
        const syncSave = () => {
          const reason = voiceRefMissing({ wav: menu.pendingRefWav, transcript: transcript.value }, p);
          if (saveRef) saveRef.disabled = Boolean(reason);
          missing.textContent = reason;
          missing.hidden = !reason;
        };
        transcript.addEventListener('input', () => {
          menu.pendingRefText = transcript.value;
          syncSave();
        });
        const loadTxt = build('button', 'appmenu__toggle-btn', p.loadTxt);
        loadTxt.type = 'button';
        loadTxt.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await menu.host.menuAction({ id: 'voice-ref-text' }).catch(() => null);
          if (!res?.ok || !res.transcript) return;
          transcript.value = res.transcript;
          menu.pendingRefText = res.transcript;
          syncSave();
        });
        saveRef = build('button', 'appmenu__toggle-btn is-active', p.saveVoice);
        saveRef.type = 'button';
        saveRef.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await menu.host.menuAction({
            id: 'voice-ref-save',
            value: {
              path: menu.pendingRefWav,
              transcript: transcript.value,
              transcriptPath: menu.pendingRefTranscriptPath,
            },
          }).catch(() => ({ ok: false, message: c.fail }));
          menu.voiceNote = res?.message || '';
          if (res?.ok) {
            menu.voiceRefForm = false;
            menu.pendingRefWav = '';
            menu.pendingRefText = '';
            menu.pendingRefTranscriptPath = '';
          }
          await menu.refresh();
        });
        const cancelRef = build('button', 'appmenu__toggle-btn', p.cancel);
        cancelRef.type = 'button';
        cancelRef.addEventListener('click', (e) => {
          e.stopPropagation();
          menu.voiceRefForm = false;
          menu.pendingRefWav = '';
          menu.pendingRefText = '';
          menu.pendingRefTranscriptPath = '';
          menu.render(menu.lastState);
        });
        const txtRow = build('div', 'appmenu__voice-install-btns');
        txtRow.append(loadTxt);
        const refBtns = build('div', 'appmenu__voice-install-btns');
        refBtns.append(saveRef, cancelRef);
        form.append(transcript, txtRow, missing, refBtns);
        form.append(build('div', 'appmenu__hint appmenu__voice-saved-in',
          fillUi(p.savedIn, { dir: String(voice.dir || '').trim() || p.voiceFolder })));
        body.append(form);
        syncSave();
      } else {
        const refRow = build('div', 'appmenu__voice-install-btns');
        const custom = String(voice.ttsRef || '').trim();
        const useMine = build('button', `appmenu__toggle-btn${custom ? ' is-active' : ''}`,
          custom ? `${voice.source || p.defaultVoice} ✓` : p.useMyVoice);
        useMine.type = 'button';
        useMine.dataset.state = custom ? 'on' : 'off';
        useMine.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await menu.host.menuAction({ id: 'voice-ref-pick' }).catch(() => null);
          if (!res?.ok || !res.path) return;
          menu.pendingRefWav = res.path;
          menu.pendingRefTranscriptPath = res.transcriptPath || '';
          menu.pendingRefText = res.transcript || '';
          menu.voiceRefForm = true;
          menu.render(menu.lastState);
        });
        refRow.append(useMine);
        const clear = build('button', `appmenu__toggle-btn${custom ? '' : ' is-active'}`,
          custom ? p.defaultVoice : `${p.defaultVoice} ✓`);
        clear.type = 'button';
        clear.dataset.state = custom ? 'off' : 'on';
        clear.addEventListener('click', async (e) => {
          e.stopPropagation();
          const res = await menu.host.menuAction({ id: 'voice-ref-clear' }).catch(() => null);
          menu.voiceNote = res?.message || p.defaultVoice;
          await menu.refresh();
        });
        refRow.append(clear);
        body.append(refRow);
      }
      body.append(build(
        'div',
        'appmenu__hint',
        menu.voiceNote || voice.dir || p.installHint,
      ));
      if (voice.status) body.append(build('div', 'appmenu__hint', voice.status));

    section(p.hearingSection, 'hearing');
  const hearing = state.hearing || { fixes: [], lastHeard: '' };
  action(v.fixLast, {
    value: hearing.fixes.length ? fillUi(p.fixesCount, { n: hearing.fixes.length }) : '',
    chevron: 'fixes',
    onClick: () => menu.toggle('fixes', state),
  });
  if (menu.expanded === 'fixes') body.append(fixPanel(menu, hearing, build, u));
  body.append(sensitivityRow(menu, hearing, build, u));
  body.append(talkKeyRow(menu, hearing, build, kbd, u));
  action(v.micTest, {
    value: menu.micTesting ? p.micListening : p.micRecord,
    onClick: async () => {
      if (menu.micTesting) return;
      menu.micTesting = true;
      menu.micTestNote = v.micTestStart;
      menu.rerender();
      try {
        menu.micTestNote = (await menu.host.menuAction({ id: 'mic-test' }))?.message || '';
      } catch {
        menu.micTestNote = v.micTestFail;
      }
      menu.micTesting = false;
      menu.rerender();
    },
  });
  if (menu.micTestNote) body.append(build('div', 'appmenu__hint appmenu__mic-test', menu.micTestNote));
  selector(p.pauseCut, {
    options: [
      { id: 'short', label: p.pauseShort },
      { id: 'normal', label: p.pauseNormal },
      { id: 'long', label: p.pauseLong },
    ],
    current: String(hearing.pauseBeforeCut || 'normal'),
    onChange: (id) => menu.act('pause-before-cut', id),
    help: 'talk',
  });

}
