'use strict';

// While Capri is dragged, decide which display the one overlay should follow.
// The cursor must sit 40px inside a different display before we switch, so the
// shared edge does not flip her back and forth. Screen points are DIP (Electron's
// cursor and window bounds); physical pixels opt in and divide by scaleFactor.

const DRAG_DISPLAY_MARGIN = 40;

function boundsOf(display) {
  if (!display) return null;
  return display.bounds || display.workArea || null;
}

function sameId(a, b) {
  return String(a) === String(b);
}

function containsPoint(point, bounds) {
  if (!point || !bounds) return false;
  const x = Number(point.x);
  const y = Number(point.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
}

function insetDepth(point, bounds) {
  return Math.min(
    point.x - bounds.x,
    bounds.x + bounds.width - point.x,
    point.y - bounds.y,
    bounds.y + bounds.height - point.y,
  );
}

function scaleOf(scaleFactor) {
  const scale = Number(scaleFactor);
  return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

function pickDragDisplay(cursor, displays, currentId, margin = DRAG_DISPLAY_MARGIN) {
  const list = (Array.isArray(displays) ? displays : []).filter((d) => boundsOf(d));
  if (!cursor || !list.length) return currentId;
  const hit = list.find((d) => containsPoint(cursor, boundsOf(d)));
  if (!hit) return currentId;
  if (sameId(hit.id, currentId)) return hit.id;
  const current = list.find((d) => sameId(d.id, currentId));
  if (!current) return currentId;
  if (insetDepth(cursor, boundsOf(hit)) < margin) return currentId;
  return hit.id;
}

function screenToOverlayLocal(point, bounds, scaleFactor = 1) {
  const scale = scaleOf(scaleFactor);
  const physical = point?.physical === true;
  const x = Number(point?.x);
  const y = Number(point?.y);
  const dipX = physical ? x / scale : x;
  const dipY = physical ? y / scale : y;
  return {
    x: dipX - Number(bounds?.x),
    y: dipY - Number(bounds?.y),
  };
}

module.exports = {
  DRAG_DISPLAY_MARGIN,
  pickDragDisplay,
  screenToOverlayLocal,
};
