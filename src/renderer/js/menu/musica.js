export function render(menu, state, ctx) {
  const { cfg } = state;
  const { section, selector, body, build, u } = ctx;
  const m = u.menu.musica;

  section(m.section, 'music', 'spotify');
  selector(m.player, {
    options: [
      { id: 'namida', label: 'NAMIDA' },
      { id: 'spotify', label: 'SPOTIFY' },
      { id: 'youtube', label: 'YOUTUBE MUSIC' },
      { id: 'none', label: 'NINGUNO' },
    ],
    current: cfg.musicPlayer || 'namida',
    onChange: (id) => menu.act('music-player', id),
    help: 'namida',
  });
  const spotify = build('div', 'appmenu__fix');
  const client = build('input', 'appmenu__input');
  client.type = 'text';
  client.placeholder = m.spotifyPh;
  client.value = state.music?.clientId || '';
  client.maxLength = 100;
  client.spellcheck = false;
  const saveClient = build('button', `appmenu__toggle-btn appmenu__fix-save is-active ${state.music?.connected ? 'is-disconnect' : 'is-connect'}`, state.music?.connected ? m.disconnect : m.connect);
  saveClient.type = 'button';
  saveClient.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.host.menuAction({
      id: state.music?.connected ? 'spotify-disconnect' : 'spotify-connect',
      value: client.value.trim(),
    }).then(() => menu.refresh()).catch(() => {});
  });
  spotify.append(build('label', 'appmenu__fix-field', 'Client ID'), client, saveClient,
    build('div', 'appmenu__hint', state.music?.connected ? m.connected : m.disconnected));
  body.append(spotify);
}