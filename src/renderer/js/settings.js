import { AppMenu, settingsTabs } from './menu.js';
import { applySettingsDomUi, pickUi } from './ui-labels.js';
import { trackDirtyFields } from './settings-dirty.js';
import { searchKeyStep } from './menu/search.js';

const root = document.querySelector('#settings');
const close = () => window.host.closeSettings();
document.querySelector('#settings-close').addEventListener('click', close);
document.querySelector('#settings-close-bottom').addEventListener('click', close);
const nav = document.createElement('nav');
nav.className = 'settings__tabs';
const content = document.createElement('section');
content.className = 'settings__content';
const menuEl = document.createElement('div');
menuEl.className = 'appmenu appmenu--settings';
menuEl.hidden = false;
content.append(menuEl);
root.append(nav, content);

const menu = new AppMenu({ el: menuEl, host: window.host, folded: () => false });
menu.settingsMode = true;
// Every render (menu actions, refresh pushes, search) goes through applyState so the
// window chrome (lang/theme/tabs/title) always matches the state being painted.
const renderMenu = menu.render.bind(menu);
// Main asks this before idle-destroying the hidden Ajustes window (pending voice / shortcut /
// any typed-in field, e.g. Cerebro API key, model, URL).
const hasDirtyFields = trackDirtyFields(menuEl);
window.capriSettingsHasUnsaved = () => Boolean(
  menu.capturingId
  || menu.pendingRefWav
  || (menu.voiceRefForm && String(menu.pendingRefText || '').trim())
  || hasDirtyFields(),
);
// Ctrl+F opens the search box (every tab at once); Esc clears it, and only then closes Ajustes.
const search = document.querySelector('#settings-search');
function setSearch(value) {
  menu.searchQuery = value;
  search.hidden = !value && document.activeElement !== search;
  if (value && menu.view !== 'main') menu.view = 'main';
  if (menu.lastState) menu.render(menu.lastState);
}
search.addEventListener('input', () => setSearch(search.value));
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    search.hidden = false;
    search.focus();
    search.select();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    if (searchKeyStep(event.key, search.value)) {
      search.value = '';
      search.hidden = true;
      setSearch('');
    } else {
      search.hidden = true;
      menu.onEscape();
    }
  }
});
const tabButtons = [];
for (const tab of settingsTabs('es')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = tab.label;
  button.addEventListener('click', () => {
    menu.settingsSection = tab.id;
    menu.view = tab.id === 'apps' ? 'apps' : 'main';
    search.value = '';
    search.hidden = true;
    menu.searchQuery = '';
    nav.querySelector('.is-active')?.classList.remove('is-active');
    button.classList.add('is-active');
    menu.render(menu.lastState);
  });
  tabButtons.push({ id: tab.id, button });
  nav.append(button);
}
nav.firstElementChild.classList.add('is-active');

menu.open = true;
// Until getMenu lands: never leave the panel blank (reuse appmenu body/hint styles).
const loadingPlate = document.createElement('div');
loadingPlate.className = 'appmenu__plate';
const loadingBody = document.createElement('div');
loadingBody.className = 'appmenu__body';
const loading = document.createElement('div');
loading.className = 'appmenu__hint';
  loading.textContent = pickUi(menu.lastState?.lang || 'es').common.loading;
loadingBody.append(loading);
loadingPlate.append(loadingBody);
menuEl.append(loadingPlate);

let pendingHint = '';
window.addEventListener('capri-settings-tab', (event) => {
  const tab = settingsTabs(menu.lastState?.lang || 'es').find((item) => item.id === event.detail);
  if (!tab) return;
  const button = [...nav.children].find((item) => item.textContent === tab.label);
  button?.click();
});
window.addEventListener('capri-setup-hint', (event) => {
  pendingHint = String(event.detail || '');
  menu.modelNote = pendingHint;
  menu.expanded = 'model';
  menu.settingsSection = 'model';
  if (menu.lastState) menu.render(menu.lastState);
});

function applyState(state) {
  const lang = state.lang === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
  applySettingsDomUi(lang);
  const tabs = settingsTabs(lang);
  for (const [i, tab] of tabs.entries()) {
    if (tabButtons[i]) tabButtons[i].button.textContent = tab.label;
  }
  document.documentElement.dataset.theme = state.cfg.theme;
  // Same about.version as Acerca de (menu:get → app.getVersion())
  const ver = String(state?.about?.version || '').replace(/^v/i, '').trim();
  const verEl = document.querySelector('.settings__ver');
  if (verEl && ver) {
    verEl.textContent = `v${ver}`;
    verEl.hidden = false;
  }
  if (pendingHint) {
    menu.modelNote = pendingHint;
    menu.expanded = 'model';
    menu.settingsSection = 'model';
    nav.querySelector('.is-active')?.classList.remove('is-active');
    tabButtons.find((t) => t.id === 'model')?.button.classList.add('is-active');
  }
  renderMenu(state); // replaces the Cargando… plate
}
menu.render = applyState;

console.time('settings:load');
// Fast paint (light): skip PATH agent scans / apps / found. Then full getMenu fills Oído devices.
Promise.all([
  document.fonts.load('500 14px Rajdhani'),
  document.fonts.load('600 14px Rajdhani'),
  document.fonts.load('400 11px JetBrains'),
  window.host.getMenu({ folded: false, light: true }),
]).then(async ([, , , light]) => {
  console.timeEnd('settings:load');
  applyState(light);
  try {
    const full = await window.host.getMenu({ folded: false, light: false });
    applyState(full);
  } catch (err) {
    console.error('[capri] settings full refresh failed', err);
  }
}).catch((err) => {
  console.error('[capri] settings load failed', err);
  loading.textContent = pickUi(menu.lastState?.lang || 'es').common.settingsLoadFail;
});
