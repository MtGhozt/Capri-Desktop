import { fillUi } from '../ui-labels.js';

export function render(menu, state, ctx) {
  const { section, action, body, build, u } = ctx;
  const a = u.menu.agentes;

  section(a.section, 'agents', 'agents');
  const agents = state.agents || [];
  for (const agent of agents) {
    const stateLabel = !agent.found ? a.notFound : agent.installed ? a.installed : a.notInstalled;
    action(agent.name, {
      setting: 'agents',
      value: agent.installed ? a.remove : a.install,
      onClick: async () => {
        const res = await menu.host.menuAction({
          id: agent.installed ? 'agent-remove' : 'agent-install',
          value: agent.id,
        }).catch(() => ({ ok: false, message: a.fail }));
        menu.agentNote = res?.ok
          ? (agent.installed ? fillUi(a.hooksRemoved, { name: agent.name }) : fillUi(a.hooksInstalled, { name: agent.name }))
          : res?.message || fillUi(a.failAgent, { name: agent.name });
        await menu.refresh();
      },
    });
    const file = build('div', 'appmenu__hint', `${stateLabel} · ${agent.file}`);
    file.dataset.setting = 'agents';
    body.append(file);
  }
  if (!agents.length) {
    const empty = build('div', 'appmenu__hint', a.empty);
    empty.dataset.setting = 'agents';
    body.append(empty);
  }
  if (menu.agentNote) {
    const note = build('div', 'appmenu__hint', menu.agentNote);
    note.dataset.setting = 'agents';
    body.append(note);
  }
  const agentsHint = build('div', 'appmenu__hint', a.hint);
  agentsHint.dataset.setting = 'agents';
  body.append(agentsHint);
}