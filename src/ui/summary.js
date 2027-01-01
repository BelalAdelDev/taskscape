/** Summary view: one row per group of repeating tasks. */
import { summarizeTasks } from '../core/grouping';
import { countStates, TASK_STATES } from '../core/tasks';
import { formatDate, makeButton, renderTags, renderTaskText, setHint } from './shared';

const MAX_VARIANTS_SHOWN = 12;

/** The hover list: one variant per line, its count on the right. */
function renderVariants(tip, variants) {
  tip.createDiv({ cls: 'ts-tip-title', text: `Variants (${variants.length})` });
  const list = tip.createDiv({ cls: 'ts-tip-list' });
  for (const v of variants.slice(0, MAX_VARIANTS_SHOWN)) {
    const item = list.createDiv({ cls: 'ts-tip-row' });
    renderTaskText(item.createSpan({ cls: 'ts-tip-name' }), v.name || '(untitled)');
    item.createSpan({ cls: 'ts-tip-count', text: `×${v.count}` });
  }
  if (variants.length > MAX_VARIANTS_SHOWN) {
    tip.createDiv({ cls: 'ts-tip-hint', text: `and ${variants.length - MAX_VARIANTS_SHOWN} more` });
  }
}

export function buildSummary(parent, tasks, hidden, ctx) {
  const { settings } = ctx;
  const counts = countStates(tasks); // ignores the state filter
  const rows = summarizeTasks(tasks, hidden, settings.dateBasis);
  if (rows.length === 0) {
    parent.createDiv({ cls: 'ts-empty', text: 'No tasks to display.' });
    return { counts, afterAttach: () => {} };
  }

  const list = parent.createDiv({ cls: 'ts-summary' });
  for (const row of rows) {
    const el = list.createDiv({ cls: 'ts-row' });

    const name = el.createSpan({ cls: 'ts-name' });
    renderTaskText(name, row.name || '(untitled)');
    makeButton(name, 'button', () => ctx.openTask(row.target));

    renderTags(el, row.tags, settings);
    el.createSpan({ cls: 'ts-count', text: `×${row.count}` });
    const start = row.start ? formatDate(row.start, settings.dateFormat) : '—';
    const end = row.end ? formatDate(row.end, settings.dateFormat) : 'open';
    el.createSpan({ cls: 'ts-dates', text: `🚀 ${start}  🏁 ${end}` });

    if (row.variants.length > 1) {
      // No aria-label (Obsidian would show a second tooltip): hidden text for screen readers instead.
      const variants = el.createSpan({ cls: 'ts-variants', text: `(${row.variants.length} variants)` });
      variants.createSpan({ cls: 'ts-sr', text: row.variants.map((v) => `${v.name} ×${v.count}`).join(', ') });
      ctx.tooltip.register(variants, (tip) => renderVariants(tip, row.variants), { tap: true });
    }

    const chips = el.createSpan({ cls: 'ts-chips' });
    for (const state of TASK_STATES) {
      const n = row.states[state];
      if (!n) continue;
      const chip = chips.createSpan();
      chip.createEl('i', { cls: ['ts-dot', `ts-state-${state}`] });
      chip.appendText(String(n));
      setHint(chip, `${n} ${state}`);
    }
  }
  return { counts, afterAttach: () => {} };
}
