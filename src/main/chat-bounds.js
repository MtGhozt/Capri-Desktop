'use strict';

// Side-chat bounds: keep the saved rectangle on the display it was on.
// If that monitor is gone, use the primary. Pure so tests can pass fake displays.

function clamp(n, lo, hi) {
  const high = hi < lo ? lo : hi;
  return Math.min(high, Math.max(lo, n));
}

function fitSize(value, fallback, min, area) {
  let size = Number(value);
  if (!Number.isFinite(size) || size <= 0) size = fallback;
  const floor = Math.min(min, area);
  if (size > area) size = area;
  if (size < floor) size = floor;
  return size;
}

function clampChatBounds(saved, displays, {
  width: defaultW = 420,
  height: defaultH = 620,
  minWidth = 320,
  minHeight = 420,
  seatGap = 160,
} = {}) {
  const list = Array.isArray(displays) ? displays : [];
  const primary = list.find((d) => d.primary) || list[0] || null;
  const wanted = saved?.displayId != null
    ? list.find((d) => String(d.id) === String(saved.displayId))
    : null;
  const display = wanted || primary;
  if (!display) {
    return { x: undefined, y: undefined, width: defaultW, height: defaultH, displayId: null };
  }
  const area = display.workArea || display.bounds;
  const width = fitSize(saved?.width, defaultW, minWidth, area.width);
  const height = fitSize(saved?.height, defaultH, minHeight, area.height);
  const hasX = Number.isFinite(Number(saved?.x));
  const hasY = Number.isFinite(Number(saved?.y));
  let x = hasX ? Number(saved.x) : area.x + Math.round((area.width - width) / 2);
  let y = hasY
    ? Number(saved.y)
    : area.y + Math.min(seatGap, Math.max(0, area.height - height));
  x = clamp(x, area.x, area.x + Math.max(0, area.width - width));
  y = clamp(y, area.y, area.y + Math.max(0, area.height - height));
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    displayId: display.id,
  };
}

module.exports = { clampChatBounds };
