const LONG_PRESS_MS = 450; // how long a finger must stay down to show the details
const MOVE_TOLERANCE = 10; // a finger that moves further than this (px) is scrolling, not pressing

/**
 * One tooltip per chart. Elements register a render function.
 *   Mouse or pen: hovering an element shows it.
 *   Touch:        pressing and holding an element shows it above the finger; a quick tap does not
 *                 (a tap keeps doing what the element does, such as opening the note).
 *                 Elements registered with `{ tap: true }` also show it on a quick tap.
 */
export class Tooltip {
  renderers = new WeakMap();
  doc = activeDocument;
  win = activeWindow;
  destroyed = false;
  /** The touch currently down on a registered element: { entry, x, y, fired, moved }. */
  press = null;
  pressTimer = 0;
  /** After a long press the finger lifts and the browser sends a click; that click is ignored until this time. */
  ignoreClickUntil = 0;
  /**
   * `host` is the chart's container. The editor can detach it and attach it again (for example when the
   * note scrolls away and back), so while it is detached the tooltip only hides. It is removed by destroy(),
   * which the block calls when it unloads.
   */
  constructor(host) {
    this.host = host;
    this.el = this.doc.body.createDiv({ cls: ['taskscape-tip', 'is-hidden'] });
    const { doc, win } = this;
    doc.addEventListener('pointermove', this.onMove, { passive: true });
    doc.addEventListener('pointerdown', this.onDown, { passive: true });
    doc.addEventListener('pointerup', this.onUp, { passive: true });
    doc.addEventListener('pointercancel', this.onCancel, { passive: true });
    doc.addEventListener('pointerout', this.onOut);
    doc.addEventListener('click', this.onClick, true);
    doc.addEventListener('contextmenu', this.onContextMenu, true);
    doc.addEventListener('scroll', this.hide, true);
    doc.addEventListener('wheel', this.hide, { capture: true, passive: true });
    doc.addEventListener('visibilitychange', this.onVisibility);
    win.addEventListener('blur', this.hide);
    this.observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(() => this.hide()) : null;
    this.observer?.observe(host);
  }
  register(target, render, { tap = false } = {}) {
    this.renderers.set(target, { render, tap });
  }
  hide = () => {
    this.el.classList.add('is-hidden');
  };
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancelPress();
    const { doc, win } = this;
    doc.removeEventListener('pointermove', this.onMove);
    doc.removeEventListener('pointerdown', this.onDown);
    doc.removeEventListener('pointerup', this.onUp);
    doc.removeEventListener('pointercancel', this.onCancel);
    doc.removeEventListener('pointerout', this.onOut);
    doc.removeEventListener('click', this.onClick, true);
    doc.removeEventListener('contextmenu', this.onContextMenu, true);
    doc.removeEventListener('scroll', this.hide, true);
    doc.removeEventListener('wheel', this.hide, true);
    doc.removeEventListener('visibilitychange', this.onVisibility);
    win.removeEventListener('blur', this.hide);
    this.observer?.disconnect();
    this.el.remove();
  }
  /** The registration of the element under the pointer (or of one of its parents inside the chart). */
  lookup(target) {
    if (!this.host.isConnected) return null;
    for (let node = target?.instanceOf(Element) ? target : null; node && node !== this.host; node = node.parentElement) {
      const entry = this.renderers.get(node);
      if (entry) return entry;
    }
    return null;
  }
  /** Shows the tooltip near (x, y): below the pointer for a mouse, above the finger for touch. */
  show(entry, x, y, touch) {
    this.el.empty();
    entry.render(this.el);
    this.el.classList.remove('is-hidden');
    const { offsetWidth: w, offsetHeight: h } = this.el;
    const left = Math.max(4, Math.min(x + (touch ? -w / 2 : 14), this.win.innerWidth - w - 8));
    const gap = touch ? 28 : 18;
    const above = y - h - (touch ? gap : 10);
    const below = y + gap;
    const top = touch ? (above >= 4 ? above : below) : below + h > this.win.innerHeight ? above : below;
    this.el.style.left = left + 'px';
    this.el.style.top = Math.max(4, top) + 'px';
  }
  cancelPress() {
    this.win.clearTimeout(this.pressTimer);
    this.press = null;
  }
  /* ---- mouse and pen ---- */
  onMove = (e) => {
    if (e.pointerType === 'touch') {
      const p = this.press;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_TOLERANCE) {
        p.moved = true;
        this.win.clearTimeout(this.pressTimer); // the finger is scrolling
      }
      return;
    }
    const entry = this.lookup(e.target);
    if (entry) this.show(entry, e.clientX, e.clientY, false);
    else this.hide();
  };
  onOut = (e) => {
    if (e.pointerType !== 'touch' && !e.relatedTarget) this.hide(); // the cursor left the window
  };
  /* ---- touch ---- */
  onDown = (e) => {
    if (e.pointerType !== 'touch') return;
    this.cancelPress();
    this.hide(); // a new touch always dismisses the previous tooltip
    const entry = this.lookup(e.target);
    if (!entry) return;
    const press = { entry, x: e.clientX, y: e.clientY, fired: false, moved: false };
    this.press = press;
    this.pressTimer = this.win.setTimeout(() => {
      if (this.press !== press || press.moved) return;
      press.fired = true;
      this.show(entry, press.x, press.y, true);
    }, LONG_PRESS_MS);
  };
  onUp = (e) => {
    const press = this.press;
    if (e.pointerType !== 'touch' || !press) return;
    this.cancelPress();
    if (press.fired) this.ignoreClickUntil = Date.now() + 700; // the lift after a long press is not a tap
    else if (!press.moved && press.entry.tap) this.show(press.entry, e.clientX, e.clientY, true);
  };
  onCancel = () => this.cancelPress(); // the browser took over the touch, usually to scroll
  /** Swallows the click that follows a long press, so it doesn't also open the note. */
  onClick = (e) => {
    if (Date.now() >= this.ignoreClickUntil) return;
    this.ignoreClickUntil = 0;
    if (this.host.contains(e.target)) {
      e.stopPropagation();
      e.preventDefault();
    }
  };
  /** A long press makes some phones open a context menu; not on the chart's own elements. */
  onContextMenu = (e) => {
    if (this.press && this.lookup(e.target)) e.preventDefault();
  };
  onVisibility = () => {
    if (this.doc.hidden) this.hide();
  };
}
