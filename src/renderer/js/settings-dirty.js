// Ajustes: fields the user typed in and has not saved (Cerebro keys / model / URL, Corregir…).
// A save re-renders the menu, so its old fields leave the DOM and stop counting; emptied ones too.

export function trackDirtyFields(root) {
  const touched = new Set();
  root.addEventListener('input', (event) => {
    const el = event.target;
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) touched.add(el);
  }, true);
  return () => {
    for (const el of touched) if (!el.isConnected) touched.delete(el);
    return [...touched].some((el) => String(el.value ?? '').trim() !== '');
  };
}
