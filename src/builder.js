/** The form shown in an empty ```taskscape block: it writes the block's options into the note for you. */
import { Notice, TFile } from 'obsidian';
import { formatBlockParams } from './core/params';
import { RANGES } from './core/range';
import { resolveNote } from './navigate';

let formCount = 0;
const FENCE = /^([ \t>]*)(`{3,}|~{3,})\s*taskscape\b/i;

/** Paths of the notes that contain tasks (every note if none are known yet), for the note field's suggestions. */
function suggestedNotes(app) {
  const files = app.vault.getMarkdownFiles();
  const withTasks = files.filter((f) => app.metadataCache.getFileCache(f)?.listItems?.some((item) => item.task !== undefined));
  return (withTasks.length ? withTasks : files)
    .map((f) => f.path)
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 1000);
}

/**
 * Replaces the (empty) body of the code block with `text`.
 * Returns 'ok', 'changed' (the note no longer matches what the form was opened on, so nothing was written)
 * or 'unavailable' (the block's place in the note is unknown, for example inside an embed).
 */
async function writeBlock(app, ctx, el, openedWith, text) {
  const section = ctx.getSectionInfo(el) ?? openedWith;
  const file = app.vault.getAbstractFileByPath(ctx.sourcePath);
  if (!section || !(file instanceof TFile)) return 'unavailable';

  let result = 'changed';
  await app.vault.process(file, (data) => {
    const eol = data.includes('\r\n') ? '\r\n' : '\n';
    const lines = data.split(/\r?\n/);
    const open = FENCE.exec(lines[section.lineStart] ?? '');
    const close = /^[ \t>]*(`{3,}|~{3,})\s*$/.exec(lines[section.lineEnd] ?? '');
    const inside = lines.slice(section.lineStart + 1, section.lineEnd);
    // The note changed (no opening fence, or no closing fence where we expect it) or the block
    // isn't empty any more: leave it alone.
    if (!open || !close || close[1][0] !== open[2][0] || inside.some((line) => line.replace(/[\s>]/g, '') !== '')) {
      return data;
    }
    // keep a quote or list prefix (for example inside a callout) on every line we add
    lines.splice(section.lineStart + 1, inside.length, ...text.split('\n').map((line) => open[1] + line));
    result = 'ok';
    return lines.join(eol);
  });
  return result;
}

export function renderBuilder(parent, { app, plugin, el, ctx }) {
  const id = `ts-form-${++formCount}`;
  const openedWith = ctx.getSectionInfo(el);
  const state = { source: plugin.settings.lastSource, view: 'gantt', range: 'all', start: '', end: '', count: '' };

  const root = parent.createDiv({ cls: 'ts-builder' });
  // The editor turns a click on a rendered block into "edit this block"; keep clicks inside the form to ourselves.
  for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'pointerdown']) {
    root.addEventListener(type, (e) => e.stopPropagation());
  }

  root.createDiv({ cls: 'ts-builder-title', text: 'Set up this chart' });
  root.createDiv({
    cls: 'ts-builder-sub',
    text: 'Choose what to show, then press Save. The options are written into the code block for you.',
  });

  const field = (container, label, controlId) => {
    const wrap = container.createDiv({ cls: 'ts-field' });
    wrap.createEl('label', { text: label, attr: { for: controlId } });
    return wrap;
  };
  const select = (wrap, controlId, options, value) => {
    const control = wrap.createEl('select', { cls: 'dropdown', attr: { id: controlId } });
    for (const [optionValue, label] of options) control.createEl('option', { text: label, attr: { value: optionValue } });
    control.value = value;
    return control;
  };

  // note
  const noteField = field(root, 'Note with your tasks', `${id}-source`);
  const source = noteField.createEl('input', {
    attr: { id: `${id}-source`, type: 'text', list: `${id}-notes`, placeholder: 'TODO/Tasks.md', autocomplete: 'off', spellcheck: 'false' },
  });
  source.value = state.source;
  const notes = noteField.createEl('datalist', { attr: { id: `${id}-notes` } });
  for (const path of suggestedNotes(app)) notes.createEl('option', { attr: { value: path } });
  const sourceError = noteField.createDiv({ cls: 'ts-field-error' });

  // view + dates
  const row = root.createDiv({ cls: 'ts-field-row' });
  const viewControl = select(field(row, 'View', `${id}-view`), `${id}-view`, [['gantt', 'Gantt'], ['summary', 'Summary']], state.view);
  const rangeControl = select(
    field(row, 'Dates', `${id}-range`),
    `${id}-range`,
    [['all', 'All dates'], ...RANGES.map((r) => [r.id, r.label]), ['custom', 'Custom dates']],
    state.range,
  );

  const customRow = root.createDiv({ cls: 'ts-field-row' });
  const startField = field(customRow, 'From', `${id}-start`);
  const startControl = startField.createEl('input', { attr: { id: `${id}-start`, type: 'date' } });
  const endField = field(customRow, 'To', `${id}-end`);
  const endControl = endField.createEl('input', { attr: { id: `${id}-end`, type: 'date' } });
  const dateError = root.createDiv({ cls: 'ts-field-error' });

  const countField = field(root, 'Show only the last … tasks (optional)', `${id}-count`);
  const countControl = countField.createEl('input', { attr: { id: `${id}-count`, type: 'number', min: '1', step: '1', placeholder: 'All' } });
  const countError = countField.createDiv({ cls: 'ts-field-error' });

  root.createDiv({
    cls: 'ts-builder-hint',
    text: '"Strict" ranges cover the whole week, month or year. The other ranges count back from today, including today.',
  });

  const preview = root.createEl('pre', { cls: 'ts-builder-preview' }).createEl('code');
  const actions = root.createDiv({ cls: 'ts-builder-actions' });
  const saveButton = actions.createEl('button', { cls: 'mod-cta', text: 'Save' });
  const status = actions.createSpan({ cls: 'ts-builder-status' });
  const manual = root.createDiv({ cls: 'ts-builder-manual is-hidden' });

  /** The options entered so far and what is wrong with them. */
  const compute = () => {
    const opts = { source: state.source.trim(), view: state.view };
    if (state.range === 'custom') {
      if (state.start) opts.start = state.start;
      if (state.end) opts.end = state.end;
    } else if (state.range !== 'all') {
      opts.range = state.range;
    }
    const countText = state.count.trim();
    if (state.view === 'gantt' && countText) opts.count = Number(countText);

    const errors = { source: '', dates: '', count: '' };
    if (!opts.source) errors.source = 'Choose the note that contains your tasks.';
    else if (!resolveNote(app, opts.source, ctx.sourcePath)) errors.source = `No note found at "${opts.source}".`;
    if (opts.start && opts.end && opts.start > opts.end) errors.dates = 'The start date is after the end date.';
    if (opts.count !== undefined && (!Number.isInteger(opts.count) || opts.count < 1)) errors.count = 'Enter a whole number, 1 or more.';
    return { opts, errors };
  };

  const update = () => {
    const { opts, errors } = compute();
    sourceError.setText(state.source.trim() ? errors.source : ''); // stay quiet until something is typed
    dateError.setText(errors.dates);
    countError.setText(errors.count);
    customRow.classList.toggle('is-hidden', state.range !== 'custom');
    countField.classList.toggle('is-hidden', state.view !== 'gantt');
    preview.setText('```taskscape\n' + formatBlockParams(opts) + '\n```');
    saveButton.disabled = Object.values(errors).some(Boolean);
    return opts;
  };

  /** Shown when the note can't be edited from here: the block to copy by hand. */
  const showManual = (message, text) => {
    manual.empty();
    manual.classList.remove('is-hidden');
    manual.createDiv({ text: message });
    const box = manual.createEl('textarea', { attr: { readonly: 'true', rows: String(text.split('\n').length) } });
    box.value = text;
    manual.createEl('button', { text: 'Copy' }).addEventListener('click', () => {
      box.select();
      void navigator.clipboard?.writeText(text).then(() => new Notice('Copied'));
    });
  };

  const save = async () => {
    const { opts, errors } = compute();
    if (Object.values(errors).some(Boolean)) return;
    const text = formatBlockParams(opts);
    saveButton.disabled = true;
    status.setText('Saving…');
    try {
      const result = await writeBlock(app, ctx, el, openedWith, text);
      if (result === 'ok') {
        status.setText('Saved. Your chart appears in a moment.');
        void plugin.rememberSource(opts.source);
        return; // Obsidian redraws the block with the new text
      }
      status.setText('');
      showManual(
        result === 'changed'
          ? 'The note changed after this form opened, so nothing was written. Copy this into the block yourself:'
          : 'This block can’t be edited from here (for example inside an embed). Copy this into the block yourself:',
        '```taskscape\n' + text + '\n```',
      );
    } catch (err) {
      status.setText('');
      new Notice(`Taskscape: could not save (${err instanceof Error ? err.message : String(err)})`);
    }
    saveButton.disabled = false;
  };

  source.addEventListener('input', () => { state.source = source.value; update(); });
  viewControl.addEventListener('change', () => { state.view = viewControl.value; update(); });
  rangeControl.addEventListener('change', () => { state.range = rangeControl.value; update(); });
  startControl.addEventListener('input', () => { state.start = startControl.value; update(); });
  endControl.addEventListener('input', () => { state.end = endControl.value; update(); });
  countControl.addEventListener('input', () => { state.count = countControl.value; update(); });
  saveButton.addEventListener('click', () => void save());
  for (const input of [source, startControl, endControl, countControl]) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void save();
      }
    });
  }

  update();
}
