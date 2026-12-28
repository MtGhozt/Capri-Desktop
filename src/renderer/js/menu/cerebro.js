import { fillUi } from '../ui-labels.js';

export async function saveShare(menu, patch) {
  await menu.host.menuAction({ id: 'model-share', value: patch }).catch(() => {});
  await menu.refresh();
}

export function brainPanel(menu, model, { build, u }) {
    const b = u.menu.cerebro;
    const wrap = build('div', 'appmenu__brain');
    wrap.dataset.setting = 'model';
    const providers = model.providers || [];
    const labelOf = (id) => providers.find((p) => p.id === id)?.label || id;
    const groups = model.groups || {};
    const freeLinks = model.freeLinks || {};
    const hasKeys = model.hasKeys || {};
    const active = model.provider || 'local';
    const activeIds = new Set(model.brains || [active]);
    const chain = (model.brainChain || [...activeIds].map((id) => ({ id, label: labelOf(id) })));
    wrap.append(build(
      'div',
      'appmenu__hint appmenu__brain-chain',
      chain.map((item, index) => `${index + 1}. ${item.label}`).join(' → '),
    ));

    const card = (title, blurb) => {
      const el = build('div', 'appmenu__brain-card');
      el.append(build('div', 'appmenu__brain-card-title', title));
      if (blurb) el.append(build('div', 'appmenu__hint', blurb));
      return el;
    };

    const pickRow = (ids, onPick, { recommend } = {}) => {
      const row = build('div', 'appmenu__brain-picks');
      for (const id of ids) {
        const text = id === recommend ? `${labelOf(id)}${b.recommended}` : labelOf(id);
        const btn = build('button', `appmenu__toggle-btn${activeIds.has(id) ? ' is-active' : ''}`, text);
        btn.type = 'button';
        if (activeIds.has(id)) btn.dataset.state = 'on';
        // Avoid focus scrolling the panel to the top on re-render.
        btn.addEventListener('mousedown', (e) => e.preventDefault());
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          onPick(id);
        });
        row.append(btn);
      }

      return row;
    };

    const providerCardsPanel = (model, { build }) => {
        const wrap = build('div', 'appmenu__brain');
        const providers = model.providers || [];
        const labelOf = (id) => providers.find((p) => p.id === id)?.label || id;
        const cardGroups = [
          [b.groups.free, ['local', 'openrouter']],
          [b.groups.limited, ['gemini', 'groq']],
          [b.groups.paid, ['openai', 'anthropic', 'deepseek', 'mistral', 'nvidia', 'xai']],
        ];
        const active = new Set(model.brains || []);
        const links = { ...(model.freeLinks || {}), ...(model.ownLinks || {}) };
        const models = model.models || {};
        const notes = menu.probeNotes || {};
        const field = (label, value, placeholder, type = 'text') => {
          const input = build('input', 'appmenu__input');
          input.type = type;
          input.value = value || '';
          input.placeholder = placeholder;
          input.spellcheck = false;
          input.autocomplete = 'off';
          input.addEventListener('keydown', (e) => e.stopPropagation());
          for (const ev of ['mousedown', 'click']) input.addEventListener(ev, (e) => e.stopPropagation());
          const row = build('label', 'appmenu__fix-field');
          row.append(build('span', 'appmenu__fix-label', label), input);
          return { input, row };
        };
        const move = (id, direction) => menu.host.menuAction({ id: 'model-reorder', value: { id, direction } }).then(() => menu.refresh());
        const priority = build('div', 'appmenu__brain-card');
        priority.append(build('div', 'appmenu__brain-card-title', b.priority));
        priority.append(build('div', 'appmenu__hint', b.priorityHint));
        for (const [index, id] of (model.brainChain || []).entries()) {
          const row = build('div', 'appmenu__row appmenu__row--sub');
          row.append(build('span', 'appmenu__label', `${index + 1}. ${id.label}`));
          const arrowActions = build('div', 'appmenu__priority-actions');
          for (const [direction, glyph, disabled] of [['up', '↑', index === 0], ['down', '↓', index === model.brainChain.length - 1]]) {
            const btn = build('button', 'appmenu__arrow', glyph);
            btn.type = 'button';
            btn.disabled = disabled;
            btn.addEventListener('click', (e) => { e.stopPropagation(); move(id.id, direction); });
            arrowActions.append(btn);
          }
          row.append(arrowActions);
          priority.append(row);
        }
        wrap.append(priority);
        for (const [group, ids] of cardGroups) {
          wrap.append(build('div', 'appmenu__brain-group', group));
          for (const id of ids) {
          const p = providers.find((item) => item.id === id) || { label: id };
          const card = build('div', 'appmenu__brain-card');
          const needsKey = !model.localIds?.includes(id) && !['local'].includes(id);
          const hasKey = Boolean(model.hasKeys?.[id]);
          const header = build('div', 'appmenu__brain-card-header');
          header.append(build('div', 'appmenu__brain-card-title', p.label));
          const toggle = build('button', `appmenu__toggle-btn${active.has(id) ? ' is-active' : ''}`,
            active.has(id) ? b.active : b.off);
          toggle.type = 'button';
          toggle.dataset.state = active.has(id) ? 'on' : 'off';
          toggle.disabled = needsKey && !hasKey;
          if (toggle.disabled) toggle.title = b.needKey;
          toggle.setAttribute('aria-pressed', String(active.has(id)));
          toggle.addEventListener('click', (e) => { e.stopPropagation(); menu.act('model-provider', id); });
          header.append(toggle);
          card.append(header);
          const key = needsKey
            ? field(b.key, '', model.hasKeys?.[id] ? b.keySavedPh : b.keyPastePh, 'password')
            : null;
          const modelField = field(b.model, models[id], p.model || b.modelExactPh);
          const url = id === 'local' ? field('URL', model.baseUrls?.[id] || model.baseUrl, 'http://localhost:1235/v1') : null;
          const link = links[id];
          if (link?.url) {
            const get = build('button', 'appmenu__toggle-btn', fillUi(b.getKey, { label: link.label }));
            get.type = 'button';
            get.addEventListener('click', (e) => { e.stopPropagation(); menu.host.menuAction({ id: 'open-url', value: link.url }); });
            card.append(get);
          }
          if (key) card.append(key.row);
          card.append(modelField.row);
          if (url) card.append(url.row);
          const actions = build('div', 'appmenu__fix-actions appmenu__card-actions');
          const probe = build('button', 'appmenu__toggle-btn appmenu__fix-save is-active', b.probe);
          probe.type = 'button';
          probe.addEventListener('click', async (e) => {
            e.stopPropagation();
            probe.disabled = true;
            const result = await menu.host.menuAction({
              id: 'model-probe',
              value: {
                provider: id,
                key: key?.input.value,
                model: modelField.input.value.trim(),
                baseUrl: url?.input.value.trim(),
              },
            }).catch(() => ({ ok: false, message: b.probeFail }));
            menu.probeNotes = { ...(menu.probeNotes || {}), [id]: result?.message || u.common.fail };
            await menu.refresh();
          });
          actions.append(probe);
          if (hasKey) {
            const remove = build('button', 'appmenu__toggle-btn appmenu__danger', b.removeKey);
            remove.type = 'button';
            remove.addEventListener('click', async (e) => {
              e.stopPropagation();
              await menu.host.menuAction({ id: 'model-key', value: { provider: id, key: '' } });
              await menu.refresh();
            });
            actions.append(remove);
          }
          if (notes[id]) {
            const message = notes[id].startsWith('Listo') || notes[id].startsWith('Done')
              ? fillUi(b.probeOk, { name: labelOf(id) }) : notes[id];
            actions.append(build('span', `appmenu__hint appmenu__brain-status${notes[id].startsWith('Listo') || notes[id].startsWith('Done') ? ' is-ok' : ' is-bad'}`, message));
          }
          card.append(actions);
          wrap.append(card);
          }
        }
        const agents = build('div', 'appmenu__brain-card');
        agents.append(build('div', 'appmenu__brain-card-title', b.agentsTitle));
        agents.append(build('div', 'appmenu__hint', b.agentsPwsh));
        for (const item of model.agentsInstalled || []) {
          const brainId = `agent-${item.id === 'cursor-agent' ? 'cursor' : item.id}`;
          const row = build('div', 'appmenu__agent-row');
          row.append(build('span', 'appmenu__agent-name', item.label));
          const toggle = build('button', `appmenu__toggle-btn${active.has(brainId) ? ' is-active' : ''}`,
            item.installed ? (active.has(brainId) ? b.active : b.off) : b.notInstalled);
          toggle.type = 'button';
          toggle.dataset.state = item.installed && active.has(brainId) ? 'on' : 'off';
          toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!item.installed) {
              menu.probeNotes = { ...(menu.probeNotes || {}), [brainId]: b.notFoundCmd };
              menu.refresh();
              return;
            }
            menu.agentNote = fillUi(active.has(brainId) ? b.deactivated : b.activated, { name: item.label });
            menu.act('model-provider', brainId);
          });
          row.append(toggle);
          if (!item.installed) {
            const cmdWrap = build('div', 'appmenu__agent-cmd');
            const command = build('input', 'appmenu__input');
            command.value = item.installHow || '';
            command.readOnly = true;
            command.title = b.copyCmdTitle;
            const copy = build('button', 'appmenu__toggle-btn', b.copy);
            copy.type = 'button';
            copy.addEventListener('click', async (e) => {
              e.stopPropagation();
              try {
                await navigator.clipboard.writeText(command.value);
                copy.textContent = b.copied;
                clearTimeout(copy.resetTimer);
                copy.resetTimer = setTimeout(() => { copy.textContent = b.copy; }, 1600);
              } catch { /* no clipboard: the command is still on screen */ }
            });
            cmdWrap.append(command, copy);
            row.append(cmdWrap);
          }
          const hint = item.installed
            ? (item.viaKnownPath ? item.note : b.installedToggle)
            : `${b.notInstalledCopy}${item.id === 'cursor-agent' ? b.cursorHint : ''}`;
          row.append(build('span', 'appmenu__hint appmenu__agent-hint',
            menu.agentNote?.startsWith(item.label)
              ? menu.agentNote
              : hint));
          agents.append(row);
        }
        wrap.append(agents);
        return wrap;
      };

    return providerCardsPanel(model, { build });
  }

export function render(menu, state, ctx) {
  const { section, toggle, body, build, u } = ctx;
  const b = u.menu.cerebro;
  const model = state.model || {
    providers: [{ id: 'local', label: 'LM Studio' }], provider: 'local', model: '', local: true,
    groups: { free: ['gemini', 'nvidia'], local: ['local', 'ollama'], own: ['openai', 'deepseek', 'gemini', 'openrouter', 'groq', 'mistral'] },
    freeLinks: {},
    hasKeys: {},
    baseUrl: 'http://localhost:1235/v1',
  };
  section(b.section, 'model', 'brain');
  if (menu.modelNote) {
    const welcome = build('div', 'appmenu__hint appmenu__brain-welcome', menu.modelNote);
    welcome.dataset.setting = 'model';
    body.append(welcome);
  }
  body.append(brainPanel(menu, model, { build, u }));
  const yn = [u.common.no, u.common.yes];
  toggle(b.shareScreen, {
    setting: 'model',
    on: model.shareScreen,
    labels: yn,
    onChange: (on) => saveShare(menu, { shareScreen: on }),
  });
  toggle(b.autoLook, {
    setting: 'model',
    on: model.autoLook,
    labels: yn,
    onChange: (on) => saveShare(menu, { autoLook: on, ...(on ? { shareScreen: true } : {}) }),
  });
  toggle(b.shareMemory, {
    setting: 'model',
    on: model.shareMemory,
    labels: yn,
    onChange: (on) => saveShare(menu, { shareMemory: on }),
  });
  const privacy = build(
    'div',
    'appmenu__hint',
    model.shareScreen
      ? (model.vision ? b.privacyOnVision : b.privacyOnNoVision)
      : b.privacyOff,
  );
  privacy.dataset.setting = 'model';
  body.append(privacy);
}
