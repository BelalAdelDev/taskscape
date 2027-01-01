/** Task model, parsing, and date/count selection. Pure: no DOM, no Obsidian. */
export const TASK_STATES = ['pending', 'on-time', 'postponed', 'cancelled'];
export const emptyCounts = () => ({ pending: 0, 'on-time': 0, postponed: 0, cancelled: 0 });
export function countStates(tasks) {
  const counts = emptyCounts();
  for (const t of tasks) counts[t.state]++;
  return counts;
}
const TASK_LINE = /^[\s-]\s\[.\]\s*/;
// Tags as Obsidian reads them: letters, numbers, "_", "-" and "/" (nested tags), after whitespace.
const TAG = /(^|\s)#([\p{L}\p{N}_/-]+)/gu;
const DUE = /📅\s[\w-]+/gu;
const DONE = /[❌✅]\s[\w-]+/gu;
/**
 * Parses lines like `- [ ] text #tag 📅 2026-10-01 ✅ 2026-10-02`.
 * State comes from the markers: ✅ on the due date = on-time, ✅ on another date = postponed,
 * ❌ = cancelled, no marker = pending.
 */
export function parseTasks(markdown) {
  const tasks = [];
  markdown.split('\n').forEach((rawLine, line) => {
    if (!TASK_LINE.test(rawLine)) return;
    const tags = [];
    const withoutTags = rawLine.replace(TASK_LINE, '').replace(TAG, (match, lead, name) => {
      if (/^\d+$/.test(name)) return match; // "#123" is not a tag
      tags.push(name);
      return lead;
    });
    const due = rawLine.match(DUE)?.map((d) => d.replace(/📅\s*/u, '')) ?? [];
    const markers = rawLine.match(DONE) ?? [];
    const done = markers.map((d) => d.replace(/[❌✅]\s*/u, ''));
    let state = 'pending';
    if (markers[0]?.includes('✅')) state = due[0] === done[0] ? 'on-time' : 'postponed';
    else if (markers[0]?.includes('❌')) state = 'cancelled';
    const text = withoutTags.replace(DUE, '').replace(DONE, '').replace(/\s+/g, ' ').trim();
    tasks.push({ text, raw: rawLine.trim(), line, due: due[0], done: done[0], state, tags });
  });
  return tasks;
}
/**
 * A YYYY-MM-DD date as that day at local midnight. (new Date('2026-10-23') means UTC midnight,
 * which is still the previous evening in the Americas.) Anything else is passed to Date as it is.
 */
export function parseDay(value) {
  if (value === undefined || value === null) return new Date(NaN);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(value);
}
const startOfDay = (value) => {
  const d = parseDay(value);
  d.setHours(0, 0, 0, 0);
  return d;
};
/** The date a task is placed by: its done date (else its due date), or always its due date. */
const taskDate = (t, basis) => (basis === 'due' ? t.due : (t.done ?? t.due));

/** Either bound may be omitted (= unbounded). `basis` is 'done' (done date, else due date) or 'due'. */
export function filterDate(tasks, start, end, basis = 'done') {
  const lo = start ? startOfDay(start) : null;
  const hi = end ? startOfDay(end) : null;
  return tasks.filter((t) => {
    const when = startOfDay(taskDate(t, basis));
    if (isNaN(when.getTime())) return false;
    return (!lo || lo <= when) && (!hi || when <= hi);
  });
}

/** Date filter first, then the last `count` tasks ordered by the same date. */
export function selectTasks(tasks, { count, start, end } = {}, basis = 'done') {
  const list = start || end ? filterDate(tasks, start, end, basis) : [...tasks];
  const time = (t) => {
    const d = parseDay(taskDate(t, basis));
    return isNaN(d.getTime()) ? -Infinity : d.getTime();
  };
  list.sort((a, b) => time(a) - time(b)); // stable: file order kept for ties
  return count ? list.slice(-count) : list;
}
