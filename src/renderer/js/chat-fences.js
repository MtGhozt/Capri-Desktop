// Split a reply into text and fenced code. Unclosed fences stay code.
// The chat window paints each block with textContent; this function never builds HTML.

function pushText(blocks, raw) {
  const text = String(raw).replace(/^\n/, '').replace(/\n$/, '');
  if (text) blocks.push({ type: 'text', text });
}

function pushCode(blocks, lang, raw) {
  const text = String(raw).replace(/\n$/, '');
  const name = String(lang || '').trim();
  if (!name && !text) return;
  blocks.push({ type: 'code', lang: name, text });
}

export function parseFences(input) {
  const text = String(input ?? '').replace(/\r\n/g, '\n');
  const blocks = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('```', i);
    if (open < 0) {
      pushText(blocks, text.slice(i));
      break;
    }
    pushText(blocks, text.slice(i, open));
    const cursor = open + 3;
    const nl = text.indexOf('\n', cursor);
    const close = text.indexOf('```', cursor);
    if (close < 0) {
      const lang = nl < 0 ? text.slice(cursor) : text.slice(cursor, nl);
      const code = nl < 0 ? '' : text.slice(nl + 1);
      pushCode(blocks, lang, code);
      break;
    }
    let lang = '';
    let codeStart = cursor;
    if (nl >= 0 && nl < close) {
      lang = text.slice(cursor, nl);
      codeStart = nl + 1;
    }
    pushCode(blocks, lang, text.slice(codeStart, close));
    i = close + 3;
  }
  return blocks;
}
