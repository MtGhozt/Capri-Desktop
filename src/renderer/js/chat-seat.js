// Ask Capri to perch on the side-chat window once the window watcher sees it.
// Closing the window clears the request; setWindows already drops her when the ledge is gone.

export function createChatSeat(capri) {
  let hwnd = null;
  return {
    request(id) {
      if (id == null || id === '') {
        hwnd = null;
        return;
      }
      hwnd = String(id);
      this.tick();
    },
    tick() {
      if (hwnd == null || capri.stowed) return;
      const win = (capri.windows?.wins || []).find((item) => String(item.id) === hwnd);
      if (!win || typeof capri.canSit !== 'function' || !capri.canSit(win)) return;
      const dx = Math.round(win.w * 0.45);
      hwnd = null;
      capri.sitOn({ win, dx });
    },
  };
}
