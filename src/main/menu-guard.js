'use strict';

// Her menu can never hold the screen. The overlay tells main when the menu opens and closes and,
// every couple of seconds, how it stands (a heartbeat). From that main:
//  - keeps the window's click-through in line with what she last asked for (a dropped or missed
//    message can't leave the whole screen taking clicks);
//  - gives the clicks back to the other windows when she stops answering;
//  - closes the menu on demand (tray "Cerrar menú", Ctrl+Alt+M, Esc while it's open), and if she
//    doesn't answer that, reloads her page.

const SILENT_MS = 6000;   // no heartbeat for this long: she's stalled
const FORCE_WAIT_MS = 2500; // after a forced close, the time she has to answer before a reload
const STUCK_MS = 5000;      // clicks taken for this long with nothing asking for them: give them back

function createMenuGuard({
  now = () => Date.now(),
  clickThrough,      // () => bool, the window's current state
  setClickThrough,   // (on) => void
  sendCommand,       // (name, payload) => void
  keyboardOff = () => {},
  reload = () => {},
  onMenu = () => {}, // (open) => void: Esc taken while it's open
  holdingClicks = () => false, // () => bool: quitSolid / menu keyboard / confirmed hover
  releaseFlags = () => {},     // () => void: clear quitSolid + hover (tray "Destrabar clics")
  log = () => {},
} = {}) {
  let menuOpen = false;
  let lastBeat = now();
  let forcedAt = 0;
  let silent = false;
  let beatInteractive = false; // what her last heartbeat said about hover
  let takenSince = 0;          // since when the window has been taking clicks unasked

  function menuChanged(open) {
    open = Boolean(open);
    if (open === menuOpen) return;
    menuOpen = open;
    log(`[capri] menu ${open ? 'open' : 'closed'}`);
    onMenu(open);
  }

  function beat(state = {}) {
    lastBeat = now();
    if (silent) {
      silent = false;
      log('[capri] overlay answering again');
    }
    if (forcedAt) forcedAt = 0;
    beatInteractive = state.interactive === true;
    menuChanged(Boolean(state.menu));
    if (state.shown && !state.menu) log('[capri] menu drawn while closed: hidden again');
    // Menu must capture clicks even when Win+L killed hover-forwarding (interactive stays false).
    if (menuOpen) {
      if (clickThrough()) setClickThrough(false, 'menu-hold');
      return;
    }
    if (typeof state.interactive !== 'boolean') return;
    const wantThrough = !state.interactive;
    if (wantThrough !== clickThrough()) {
      log(`[capri] click-through was ${clickThrough() ? 'on' : 'off'}, she wants it ${wantThrough ? 'on' : 'off'} (menu=${Boolean(state.menu)} folding=${Boolean(state.folding)} dragging=${Boolean(state.dragging)})`);
      setClickThrough(wantThrough, 'heartbeat');
    }
  }

  function forceClose(reason = 'shortcut') {
    log(`[capri] menu force-closed (${reason})`);
    keyboardOff();
    sendCommand('menu-close', { force: true });
    // Clear menuOpen before re-enabling click-through (setClickThrough gates on menuOpen).
    menuChanged(false);
    setClickThrough(true, `force-close:${reason}`);
    forcedAt = now();
  }

  function tick() {
    const t = now();
    if (forcedAt && t - forcedAt >= FORCE_WAIT_MS) {
      forcedAt = 0;
      log('[capri] overlay did not answer the forced close: reloading it');
      setClickThrough(true, 'force-reload');
      reload();
      return;
    }
    if (t - lastBeat >= SILENT_MS && !silent) {
      silent = true;
      log(`[capri] overlay silent for ${Math.round((t - lastBeat) / 1000)}s: click-through on`);
      // Lock/sleep freezes her page: close the menu in the renderer too (not only click-through),
      // or after unlock the overlay stays interactive over Ajustes. No forcedAt — a long lock
      // must not reload her every few seconds.
      keyboardOff();
      sendCommand('menu-close', { force: true });
      menuChanged(false);
      setClickThrough(true, 'silent');
      beatInteractive = false;
    }
    // Watchdog: right after boot (Explorer not settled) the window can end up taking every click
    // with no menu, no ¿Salir?, no keyboard and no hover confirmed by her page.
    if (clickThrough() || menuOpen || beatInteractive || holdingClicks()) takenSince = 0;
    else if (!takenSince) takenSince = t;
    else if (t - takenSince >= STUCK_MS) {
      log(`[capri] click-through recovered: window took clicks for ${Math.round((t - takenSince) / 1000)}s unasked`);
      takenSince = 0;
      setClickThrough(true, 'watchdog');
    }
  }

  // Startup / did-finish-load / ready-to-show: click-through on unless something asked for clicks.
  function enforce(reason = 'startup') {
    if (menuOpen || beatInteractive || holdingClicks()) return;
    setClickThrough(true, reason);
  }

  // Tray "Destrabar clics": click-through back on, stuck hover/quitSolid/menu/keyboard flags cleared.
  function unstick() {
    log('[capri] unstick clicks (tray)');
    releaseFlags();
    keyboardOff();
    beatInteractive = false;
    takenSince = 0;
    menuChanged(false);
    setClickThrough(true, 'unstick');
  }

  return { beat, forceClose, tick, menuChanged, enforce, unstick, get menuOpen() { return menuOpen; } };
}

module.exports = { createMenuGuard, SILENT_MS, FORCE_WAIT_MS, STUCK_MS };
