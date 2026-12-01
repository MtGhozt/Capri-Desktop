// Ajustes Ctrl+F: filter every row of every tab by the typed text (accent / case insensitive).

export function normalizeQuery(text) {
  return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// items: [{ section?: true, text }] in page order → visible flags, or null for an empty query.
// A row shows when it matches (with its section heading); a matching heading shows its whole section.
export function searchVisibility(items, query) {
  const q = normalizeQuery(query);
  if (!q) return null;
  const visible = items.map(() => false);
  let heading = -1;
  let headingHit = false;
  items.forEach((item, i) => {
    const hit = normalizeQuery(item.text).includes(q);
    if (item.section) {
      heading = i;
      headingHit = hit;
      visible[i] = hit;
    } else if (hit || headingHit) {
      visible[i] = true;
      if (heading >= 0) visible[heading] = true;
    }
  });
  return visible;
}

export const searchKeyStep = (key, query) => (key === 'Escape' && normalizeQuery(query) ? 'clear' : null);

// Hides / shows the rows of the settings body for `query`. False = no query, caller filters by tab.
export function applySearch(body, query) {
  const kids = [...body.children];
  const visible = searchVisibility(
    kids.map((el) => ({ section: el.classList.contains('appmenu__section'), text: el.textContent })),
    query,
  );
  if (!visible) return false;
  kids.forEach((el, i) => { el.hidden = !visible[i]; });
  return true;
}