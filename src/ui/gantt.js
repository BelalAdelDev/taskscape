/** Gantt view: one bar per task, packed into lanes. */
import { DENSITIES } from '../core/settings';
import { buildTimeline, packLanes } from '../core/timeline';
import { formatDate, renderTags, renderTaskText } from './shared';

export function buildGantt(parent, tasks, hidden, ctx, scroll) {
  const { settings } = ctx;
  const { dayWidth, laneHeight } = DENSITIES[settings.density];
  const layout = packLanes(buildTimeline(tasks), hidden);
  const { days, bars, laneCount, counts } = layout;
  if (days.length === 0) {
    parent.createDiv({ cls: 'ts-empty', text: 'No tasks to display.' });
    return { counts, afterAttach: () => {} };
  }

  const width = days.length * dayWidth;
  const outer = parent.createDiv({ cls: 'ts-gantt' });
  const ruler = outer.createDiv({ cls: 'ts-ruler' });
  ruler.style.width = width + 'px';
  const body = outer.createDiv({ cls: 'ts-gantt-body' });
  body.style.width = width + 'px';
  body.style.height = laneCount * laneHeight + 'px';
  body.style.setProperty('--ts-lane-h', laneHeight + 'px');

  days.forEach((day, i) => {
    // a tick and a faint line on every first day of the week
    const [y, m, d] = day.split('-').map(Number);
    if (new Date(y, m - 1, d).getDay() !== (settings.weekStart === 'sunday' ? 0 : 1)) return;
    ruler.createDiv({ cls: 'ts-tick', text: formatDate(day, settings.axisDateFormat) }).style.left = i * dayWidth + 'px';
    body.createDiv({ cls: 'ts-week' }).style.left = i * dayWidth + 'px';
  });

  for (const { task, start, end, lane } of bars) {
    // No aria-label here: Obsidian would show its own delayed tooltip next to ours.
    // Screen readers get the same information from visually hidden text.
    const bar = body.createDiv({ cls: ['ts-bar', `ts-state-${task.state}`] });
    bar.createSpan({
      cls: 'ts-sr',
      text: `${task.text || '(untitled)'}, ${task.state}, ${task.due} to ${task.done ?? 'open'}`,
    });
    bar.style.left = start * dayWidth + 'px';
    bar.style.width = (end - start + 1) * dayWidth - 2 + 'px';
    bar.style.top = lane * laneHeight + 3 + 'px';
    bar.style.height = laneHeight - 6 + 'px';

    bar.addEventListener('click', () => ctx.openTask(task));
    ctx.tooltip.register(bar, (tip) => {
      renderTaskText(tip.createDiv({ cls: 'ts-tip-title' }), task.text || '(untitled)');
      const dates = `${formatDate(task.due, settings.dateFormat)} → ${task.done ? formatDate(task.done, settings.dateFormat) : 'open'}`;
      tip.createDiv({ cls: 'ts-tip-meta', text: `${dates} · ${task.state}` });
      renderTags(tip, task.tags, settings, 'div');
      tip.createDiv({ cls: 'ts-tip-hint', text: 'Click to open in note' });
    });
  }

  const rememberScroll = () => {
    const i = Math.min(days.length - 1, Math.floor(outer.scrollLeft / dayWidth));
    scroll.anchor = { day: days[i], offset: outer.scrollLeft - i * dayWidth };
  };

  const afterAttach = () => {
    const anchor = scroll.anchor;
    if (anchor) {
      // Redraw: the same date stays at the left edge (the nearest later date if it is gone).
      let i = days.indexOf(anchor.day);
      let offset = anchor.offset;
      if (i === -1) {
        i = days.findIndex((d) => d >= anchor.day);
        offset = 0;
        if (i === -1) i = days.length - 1;
      }
      outer.scrollLeft = i * dayWidth + offset;
    } else {
      // First draw: jump to the latest dates (retry next frame in case layout isn't ready yet).
      outer.scrollLeft = outer.scrollWidth;
      activeWindow.requestAnimationFrame(() => {
        if (!scroll.anchor || scroll.anchor.day === days[0]) {
          outer.scrollLeft = outer.scrollWidth;
          rememberScroll();
        }
      });
    }
    outer.addEventListener('scroll', rememberScroll);
  };

  return { counts, afterAttach };
}
