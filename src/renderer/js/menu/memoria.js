export function render(menu, state, ctx) {
  const { section, action, u } = ctx;
  const m = u.menu.memoria;

  section(m.section, 'memory');
  action(m.forget, {
    value: menu.confirmForget ? u.common.confirm : '',
    danger: menu.confirmForget,
    onClick: () => menu.act('forget'),
  });
  action(m.persona, {
    setting: 'memory',
    value: 'PERSONA.MD',
    onClick: () => menu.act('persona-open'),
  });
  action(m.memory, {
    setting: 'memory',
    value: 'MEMORY.MD',
    onClick: () => menu.act('memory-open'),
  });
  action(m.reload, { setting: 'memory', value: 'RELEER', onClick: () => menu.act('persona-reload') });
}