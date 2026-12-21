// Keep the transmission panel beside whoever is on screen (Capri, dormant star, biochip).

import { uiFrom, panelAnchorFromUi } from '../ui-from.js';

export function wirePanelAnchor({ capri, panel, dormant, chip, machine }) {
  const capriUp = () => !capri.hidden && !capri.stowed && machine.get() !== 'DORMANT';
  const sync = () => {
    const lean = capri.pointing ? -capri.pointing.dir : 0;
    panel.setAnchor(
      panelAnchorFromUi(uiFrom({ capri, dormantRect: dormant.rect(), chip, machineState: machine.get() }), lean),
      capri.view,
    );
  };
  panel.syncAnchor = sync;
  return {
    onMove(head) {
      if (capriUp()) panel.setAnchor({ ...head, lean: capri.pointing ? -capri.pointing.dir : 0 }, capri.view);
      else sync();
    },
    onStow() { if (panel.visible) sync(); },
    onDormantOpen() { if (panel.visible) sync(); },
  };
}