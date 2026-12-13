/** One hover tooltip per chart. Elements register a render function; hovering them shows it. */
export class Tooltip {
  renderers = new WeakMap();
  doc = activeDocument;
  win = activeWindow;
  destroyed = false;
  /**
   * `host` is the chart's container. The editor can detach it and attach it again (for example when the
   * note scrolls away and back), so while it is detached the tooltip only hides. It is removed by destroy(),
   * which the block calls when it unloads.
   */
  constructor(host) {
    this.host = host;
    this.el = this.doc.body.createDiv({ cls: ['taskscape-tip', 'is-hidden'] });
    this.doc.addEventListener('mousemove', this.onMove, { passive: true });
    this.doc.addEventListener('mouseout', this.onOut);
    this.doc.addEventListener('scroll', this.hide, true);
    this.doc.addEventListener('wheel', this.hide, { capture: true, passive: true });
    this.doc.addEventListener('visibilitychange', this.onVisibility);
    this.win.addEventListener('blur', this.hide);
    this.observer =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(() => this.hide())
        : null;
    this.observer?.observe(host);
  }
  register(target, render) {
    this.renderers.set(target, render);
  }
  hide = () => {
    this.el.classList.add('is-hidden');
  };
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.doc.removeEventListener('mousemove', this.onMove);
    this.doc.removeEventListener('mouseout', this.onOut);
    this.doc.removeEventListener('scroll', this.hide, true);
    this.doc.removeEventListener('wheel', this.hide, true);
    this.doc.removeEventListener('visibilitychange', this.onVisibility);
    this.win.removeEventListener('blur', this.hide);
    this.observer?.disconnect();
    this.el.remove();
  }
  onMove = (e) => {
    if (!this.host.isConnected) {
      this.hide();
      return;
    }
    let render;
    const hit = e.target; // instanceOf() also works for nodes in pop-out windows
    for (let node = hit?.instanceOf(Element) ? hit : null; node && node !== this.host; node = node.parentElement) {
      render = this.renderers.get(node);
      if (render) break;
    }
    if (!render) {
      this.hide();
      return;
    }
    this.el.empty();
    render(this.el);
    this.el.classList.remove('is-hidden');
    const x = Math.min(e.clientX + 14, this.win.innerWidth - this.el.offsetWidth - 8);
    const below = e.clientY + 18;
    const y = below + this.el.offsetHeight > this.win.innerHeight ? e.clientY - this.el.offsetHeight - 10 : below;
    this.el.style.left = Math.max(4, x) + 'px';
    this.el.style.top = y + 'px';
  };
  onOut = (e) => {
    if (!e.relatedTarget) this.hide(); // cursor left the window
  };
  onVisibility = () => {
    if (this.doc.hidden) this.hide();
  };
}
