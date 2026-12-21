// Where effects and the transmission panel aim when Capri is folded, stowed, or away.

const STAR_H = 104;

/** @typedef {{ left:number, top:number, width:number, height:number }} DomRect */

/**
 * Same visibility order as app/commands fxFrom: Capri → dormant capsule → biochip → screen center.
 * @param {{ capri: { hidden: boolean, stowed: boolean, head: () => object }, dormantRect: DomRect | null, chip: { visible: boolean, x: number, y: number, w: number, h: number } | null, machineState: string, viewW?: number, viewH?: number }} p
 */
export function uiFrom({ capri, dormantRect, chip, machineState, viewW = innerWidth, viewH = innerHeight }) {
  if (!capri.hidden && !capri.stowed && machineState !== 'DORMANT') {
    return { kind: 'head', head: capri.head() };
  }
  if (dormantRect) {
    return {
      kind: 'dormant',
      rect: dormantRect,
      x: dormantRect.left + dormantRect.width / 2,
      y: dormantRect.top + dormantRect.height / 2,
    };
  }
  if (chip?.visible) {
    return { kind: 'chip', x: chip.x + chip.w / 2, y: chip.y + chip.h / 2 };
  }
  return { kind: 'fallback', x: viewW / 2, y: viewH - 40 };
}

/** @param {ReturnType<typeof uiFrom>} ui */
export function fxPointFromUi(ui) {
  if (ui.kind === 'head') return ui.head;
  return { x: ui.x, y: ui.y };
}

/**
 * Panel crown/lean anchor from uiFrom (head keeps lean from the caller).
 * @param {ReturnType<typeof uiFrom>} ui
 * @param {number} [lean]
 */
export function panelAnchorFromUi(ui, lean = 0) {
  if (ui.kind === 'head') return { ...ui.head, lean };
  const { x } = ui;
  if (ui.kind === 'dormant') {
    const r = ui.rect;
    const top = r.top + 8;
    const y = r.top + Math.min(STAR_H * 0.45, Math.max(24, r.height * 0.38));
    return { x, y, top, lean: 0 };
  }
  const y = ui.y;
  return { x, y, top: y - 56, lean: 0 };
}