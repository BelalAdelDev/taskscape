/** Quick date ranges for the `range:` option of a block. Pure. */

export const RANGES = [
  { id: 'last-7-days', label: 'Last 7 days' },
  { id: 'this-week', label: 'This week (strict)' },
  { id: 'last-30-days', label: 'Last 30 days' },
  { id: 'this-month', label: 'This month (strict)' },
  { id: 'last-365-days', label: 'Last 365 days' },
  { id: 'this-year', label: 'This year (strict)' },
];

/** "Last 30 days", "last-30-days", "this month (strict)" … become an id such as 'last-30-days'; null if unknown. */
export function normalizeRange(value) {
  const key = value.toLowerCase().replace(/strict/g, '').replace(/[^a-z0-9]/g, '');
  return RANGES.find((r) => r.id.replace(/-/g, '') === key)?.id ?? null;
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/**
 * The first and last day (YYYY-MM-DD) of a range, counted from `today`.
 * "Last N days" counts back from today and includes today. The "strict" ranges are calendar periods
 * (the whole week, month or year, even the part still to come); a week starts on Monday or Sunday.
 */
export function resolveRange(id, today = new Date(), weekStart = 'monday') {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const rolling = { 'last-7-days': 7, 'last-30-days': 30, 'last-365-days': 365 }[id];
  if (rolling) return { start: ymd(addDays(day, -(rolling - 1))), end: ymd(day) };

  if (id === 'this-week') {
    const firstDay = weekStart === 'sunday' ? 0 : 1;
    const start = addDays(day, -((day.getDay() - firstDay + 7) % 7));
    return { start: ymd(start), end: ymd(addDays(start, 6)) };
  }
  if (id === 'this-month') {
    return { start: ymd(new Date(day.getFullYear(), day.getMonth(), 1)), end: ymd(new Date(day.getFullYear(), day.getMonth() + 1, 0)) };
  }
  if (id === 'this-year') {
    return { start: `${day.getFullYear()}-01-01`, end: `${day.getFullYear()}-12-31` };
  }
  throw new Error(`Unknown range "${id}"`);
}
