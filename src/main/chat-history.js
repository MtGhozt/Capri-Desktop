'use strict';

// Side-chat transcript. Lives in the main process so a 60s idle destroy of the
// window does not forget it. Never written to disk; the process exit clears it.

const LIMIT = 30;

function createChatHistory(limit = LIMIT) {
  const items = [];
  return {
    add(role, text) {
      const line = String(text ?? '');
      if (!line.trim()) return;
      items.push({ role, text: line });
      while (items.length > limit) items.shift();
    },
    list() {
      return items.map((item) => ({ role: item.role, text: item.text }));
    },
    clear() {
      items.length = 0;
    },
  };
}

module.exports = { createChatHistory, LIMIT };
