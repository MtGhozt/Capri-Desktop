'use strict';

// One side-chat BrowserWindow. Same idle-destroy rules as Ajustes: hide on close,
// destroy after 60s unless the input still has unsent text. The overlay stays click-through.

const path = require('node:path');
const config = require('./config');
const state = require('./state');
const { clampChatBounds } = require('./chat-bounds');
const { createChatHistory } = require('./chat-history');
const { wireIdleDestroy, cancelIdleDestroy, IDLE_DESTROY_MS } = require('./settings-window');

const CHAT_URL = 'capri://app/src/renderer/chat.html';
const history = createChatHistory();

let current = null;
let installed = false;
let pendingReply = false;
let relayGetOverlay = null;

function bindChatRelay(getOverlay) {
  relayGetOverlay = typeof getOverlay === 'function' ? getOverlay : null;
}

function alive(win = current) {
  return Boolean(win && !win.isDestroyed?.());
}

function noteRelay(channel, payload) {
  if (alive() && current.webContents) {
    try { current.webContents.send(channel, payload); } catch { /* closing */ }
  }
  if (!pendingReply) return;
  if (channel !== 'chat:done' && channel !== 'chat:error') return;
  pendingReply = false;
  const text = payload?.text;
  if (text) history.add('capri', String(text));
}

function ensureRelay() {
  const overlay = relayGetOverlay?.();
  const wc = overlay?.webContents;
  if (!wc || typeof wc.send !== 'function' || wc.__capriChatRelay) return;
  wc.__capriChatRelay = true;
  const orig = wc.send.bind(wc);
  wc.send = (channel, ...args) => {
    const result = orig(channel, ...args);
    if (typeof channel === 'string' && channel.startsWith('chat:')) noteRelay(channel, args[0]);
    return result;
  };
}

function relayCommand(name, payload) {
  const overlay = relayGetOverlay?.();
  if (!overlay || overlay.isDestroyed?.()) return;
  try { overlay.webContents.send('capri:command', { name, ...payload }); } catch { /* gone */ }
}

function nativeHwnd(win) {
  if (typeof win?.getNativeWindowHandle !== 'function') return '';
  try {
    const buf = win.getNativeWindowHandle();
    if (!buf?.length) return '';
    const value = buf.length >= 8 ? buf.readBigUInt64LE(0) : BigInt(buf.readUInt32LE(0));
    return value.toString();
  } catch {
    return '';
  }
}

function perch(win) {
  if (state.fullscreenGame) return;
  const hwnd = nativeHwnd(win);
  if (!hwnd) return;
  relayCommand('sit-chat', { hwnd });
}

function dropPerch() {
  relayCommand('sit-chat', { hwnd: null });
}

function displaysOf() {
  const screen = require('electron').screen;
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    primary: d.id === primary.id,
    bounds: d.bounds,
    workArea: d.workArea,
  }));
}

function rememberBounds(win) {
  if (!alive(win) || typeof win.getBounds !== 'function') return;
  const b = win.getBounds();
  const displays = displaysOf();
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const hit = displays.find((d) => {
    const area = d.bounds || d.workArea;
    return cx >= area.x && cx < area.x + area.width && cy >= area.y && cy < area.y + area.height;
  }) || displays.find((d) => d.primary) || null;
  config.save({
    chatWindow: {
      x: Math.round(b.x),
      y: Math.round(b.y),
      width: Math.round(b.width),
      height: Math.round(b.height),
      displayId: hit ? hit.id : null,
    },
  });
}

function watchBounds(win) {
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      try { rememberBounds(win); } catch { /* display gone mid-move */ }
    }, 300);
  };
  win.on?.('moved', schedule);
  win.on?.('resized', schedule);
}

function hideChatWindow(win) {
  if (!alive(win)) return;
  win.hide();
}

async function chatHasUnsaved(win) {
  if (!alive(win)) return false;
  try {
    return Boolean(await win.webContents.executeJavaScript(
      'typeof window.capriChatHasUnsaved === "function" && !!window.capriChatHasUnsaved()',
    ));
  } catch {
    return false;
  }
}

function createChatWindow({
  BrowserWindow,
  existing,
  url = CHAT_URL,
  options = {},
  hasUnsaved = chatHasUnsaved,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
  idleMs = IDLE_DESTROY_MS,
} = {}) {
  const { onTrace, bounds, ...windowOptions } = options;
  if (existing && !existing.isDestroyed()) {
    cancelIdleDestroy(existing);
    onTrace?.('show', 'chat-reuse');
    existing.show?.();
    onTrace?.('focus', 'chat-reuse');
    existing.focus?.();
    return existing;
  }
  const win = new BrowserWindow({
    width: 420,
    height: 620,
    minWidth: 320,
    minHeight: 420,
    resizable: true,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    title: 'Capri',
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    ...windowOptions,
  });
  if (bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y)) {
    win.setBounds?.({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
  }
  win.setMenu?.(null);
  win.removeMenu?.();
  wireIdleDestroy(win, { hasUnsaved, setTimeoutFn, clearTimeoutFn, idleMs });
  win.on?.('show', () => perch(win));
  win.on?.('hide', () => dropPerch());
  win.on?.('close', (event) => {
    if (win.__capriAllowClose) return;
    event?.preventDefault?.();
    hideChatWindow(win);
  });
  win.on?.('closed', () => {
    if (current === win) current = null;
  });
  win.loadURL?.(url);
  win.once?.('ready-to-show', () => {
    onTrace?.('show', 'chat-ready');
    win.show?.();
  });
  return win;
}

function openSideChat() {
  const { BrowserWindow } = require('electron');
  const fresh = !alive(current);
  let bounds;
  if (fresh) {
    try { bounds = clampChatBounds(config.load().chatWindow, displaysOf()); } catch { bounds = null; }
  }
  current = createChatWindow({
    BrowserWindow,
    existing: current,
    options: bounds ? { bounds } : {},
  });
  if (fresh) watchBounds(current);
  return current;
}

function installChatWindow({ ipcMain, turn } = {}) {
  if (installed || !ipcMain || !turn?.send) return;
  installed = true;
  const { app, clipboard } = require('electron');
  app.on?.('before-quit', () => {
    if (alive()) current.__capriAllowClose = true;
  });
  app.on?.('will-quit', () => history.clear());
  const inner = turn.send.bind(turn);
  turn.send = async (text, meta) => {
    ensureRelay();
    const line = String(text || '').trim();
    const fromWindow = Boolean(meta && meta.src === 'window');
    if (fromWindow && line) {
      history.add('you', line);
      pendingReply = true;
    }
    try {
      return await inner(text, meta);
    } finally {
      pendingReply = false;
    }
  };
  ipcMain.handle('chatwin:history', () => history.list());
  ipcMain.handle('chatwin:copy', (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });
  ipcMain.on('chatwin:min', () => { if (alive()) current.minimize(); });
  ipcMain.on('chatwin:max', () => {
    if (!alive()) return;
    if (current.isMaximized?.()) current.unmaximize();
    else current.maximize();
  });
  ipcMain.on('chatwin:hide', () => hideChatWindow(current));
}

module.exports = {
  createChatWindow,
  hideChatWindow,
  chatHasUnsaved,
  openSideChat,
  installChatWindow,
  bindChatRelay,
  ensureRelay,
  IDLE_DESTROY_MS,
};
