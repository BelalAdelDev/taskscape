import { moment } from 'obsidian';
import { isHighlightedTag } from '../core/settings';

/** Formats a YYYY-MM-DD date with a Moment.js format. Anything else is returned unchanged. */
export function formatDate(value, format) {
  if (!value) return '';
  const date = moment(value, 'YYYY-MM-DD', true);
  return date.isValid() ? date.format(format) : value;
}

/** Sets Obsidian's own tooltip on a control (Obsidian shows `aria-label` after a short delay). */
export function setHint(el, text) {
  el.setAttribute('aria-label', text);
}

/** A long address becomes "example.com/…" so it doesn't stretch a line. */
function shortUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    return u.pathname.length > 1 || u.search || u.hash ? `${host}/…` : host;
  } catch {
    return url;
  }
}

// [text](url)  |  [[note]] or [[note|alias]]  |  a bare http(s) address
const TEXT_TOKEN = /\[([^\]]+)\]\([^)]*\)|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|https?:\/\/[^\s<>)\]]+/g;

/**
 * Renders task text: `$\to$` becomes →; links and wikilinks become underlined text;
 * a bare address becomes its short form (example.com/…).
 */
export function renderTaskText(el, text) {
  const source = text.replace(/\$\s*\\(?:to|rightarrow)\s*\$/g, '→');
  let last = 0;
  let m;
  TEXT_TOKEN.lastIndex = 0;
  while ((m = TEXT_TOKEN.exec(source)) !== null) {
    if (m.index > last) el.appendText(source.slice(last, m.index));
    let label = m[1] ?? m[3] ?? m[2];
    let trailing = '';
    if (label === undefined) {
      const url = m[0].replace(/[.,;:!?]+$/, ''); // punctuation after an address is not part of it
      trailing = m[0].slice(url.length);
      label = shortUrl(url);
    }
    el.createEl('u', { text: label });
    if (trailing) el.appendText(trailing);
    last = TEXT_TOKEN.lastIndex;
  }
  if (last < source.length) el.appendText(source.slice(last));
}

/** Tags as pills. Highlighted tags (see settings) get an accent color. Adds nothing when there is nothing to show. */
export function renderTags(parent, tags, settings, element = 'span') {
  if (!settings.showTags || tags.length === 0) return;
  const wrap = parent.createEl(element, { cls: 'ts-tags' });
  for (const tag of tags) {
    const pill = wrap.createSpan({ cls: 'ts-tag', text: `#${tag}` });
    if (isHighlightedTag(tag, settings.highlightTags)) pill.classList.add('is-highlight');
  }
}

/** Makes an element behave like a keyboard-accessible button or switch. */
export function makeButton(el, role, onActivate) {
  el.setAttribute('role', role);
  el.tabIndex = 0;
  el.addEventListener('click', onActivate);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate();
    }
  });
}
