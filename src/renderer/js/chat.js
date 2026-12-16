import { parseFences } from './chat-fences.js';
import { redactSecrets } from './redact-keys.js';
import { applyChatDomUi } from './ui-labels.js';

const host = window.host;
const log = document.querySelector('#chat-log');
const form = document.querySelector('#chat-form');
const input = document.querySelector('#chat-input');

let busy = false;
let live = null;
let acc = '';

window.capriChatHasUnsaved = () => Boolean(input?.value.trim());

function scroll() {
  log.scrollTop = log.scrollHeight;
}

function copyButton(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chat__copy';
  button.textContent = 'Copiar';
  button.addEventListener('click', () => {
    Promise.resolve(host.chatCopy(text)).then(() => {
      button.textContent = 'Copiado';
      setTimeout(() => { button.textContent = 'Copiar'; }, 1500);
    }).catch(() => {});
  });
  return button;
}

function paint(body, text) {
  body.replaceChildren();
  for (const block of parseFences(redactSecrets(text))) {
    if (block.type === 'code') {
      const wrap = document.createElement('div');
      wrap.className = 'chat__code';
      if (block.lang) {
        const lang = document.createElement('span');
        lang.className = 'chat__lang';
        lang.textContent = block.lang;
        wrap.append(lang);
      }
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = block.text;
      pre.append(code);
      wrap.append(pre, copyButton(block.text));
      body.append(wrap);
    } else {
      const p = document.createElement('p');
      p.textContent = block.text;
      body.append(p);
    }
  }
}

function addMessage(role, text) {
  const article = document.createElement('article');
  article.className = `chat__msg is-${role}`;
  const body = document.createElement('div');
  paint(body, text);
  article.append(body);
  log.append(article);
  scroll();
  return body;
}

function finishCapri(text) {
  const safe = typeof text === 'string' ? text : acc;
  if (live) paint(live, safe);
  else if (safe.trim()) addMessage('capri', safe);
  busy = false;
  live = null;
  acc = '';
  input?.focus();
}

host.onChatToken((piece) => {
  if (!busy) return;
  acc += typeof piece === 'string' ? piece : (piece?.text || '');
  if (!live) live = addMessage('capri', acc);
  else paint(live, acc);
  scroll();
});

host.onChatDone((payload) => {
  if (!busy) return;
  finishCapri(typeof payload?.text === 'string' ? payload.text : acc);
});

host.onChatError((payload) => {
  if (!busy) return;
  finishCapri(payload?.text || 'No pude responder.');
});

async function send() {
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = '';
  addMessage('you', text);
  busy = true;
  acc = '';
  live = null;
  try {
    await host.sendChat(text, { src: 'window' });
  } catch {
    if (busy) finishCapri('No pude responder.');
    return;
  }
  if (busy) finishCapri(acc);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  send();
});

document.querySelector('#chat-min').addEventListener('click', () => host.chatMinimize());
document.querySelector('#chat-max').addEventListener('click', () => host.chatMaximize());
document.querySelector('#chat-close').addEventListener('click', () => host.chatHide());

host.getConfig().then((cfg) => {
  const lang = cfg?.lang === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
  applyChatDomUi(lang);
  document.documentElement.dataset.theme = cfg?.ui?.theme === 'capri' ? 'capri' : 'cyberpunk';
}).catch(() => {});

host.chatHistory().then((rows) => {
  for (const row of rows || []) addMessage(row.role === 'you' ? 'you' : 'capri', row.text || '');
  input?.focus();
}).catch(() => { input?.focus(); });
