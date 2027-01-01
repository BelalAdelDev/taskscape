/** Plugin settings: defaults, validation, color themes, density and tag highlighting. Pure. */

export const DEFAULT_SETTINGS = {
  /** 'default' follows the Obsidian theme; or 'vivid', 'pastel', 'colorblind', 'custom'. */
  colorTheme: 'default',
  customColors: { pending: '#2f6bff', 'on-time': '#12c26a', postponed: '#ff9f0a', cancelled: '#ff3b4e' },
  /** 'compact', 'normal' or 'spacious'. */
  density: 'normal',
  /** 'done' (done date, else due date) or 'due'. */
  dateBasis: 'done',
  /** First day of the week: 'monday' or 'sunday'. Used by the "this week" range and the Gantt week markers. */
  weekStart: 'monday',
  /** Moment.js formats. */
  dateFormat: 'YYYY-MM-DD',
  axisDateFormat: 'M/D',
  showTags: true,
  /** Tag names separated by commas; "*" is a wildcard, e.g. "*-cyclic, auto". */
  highlightTags: '',
  /** The note chosen last in the block builder, offered again next time. */
  lastSource: '',
};

export const COLOR_PRESETS = {
  vivid: { pending: '#2f6bff', 'on-time': '#12c26a', postponed: '#ff9f0a', cancelled: '#ff3b4e' },
  pastel: { pending: '#8fb4ff', 'on-time': '#8fe0b0', postponed: '#ffc98a', cancelled: '#ff9fa8' },
  // Okabe-Ito palette, distinguishable with the common kinds of color blindness
  colorblind: { pending: '#0072b2', 'on-time': '#009e73', postponed: '#e69f00', cancelled: '#d55e00' },
};

export const DENSITIES = {
  compact: { dayWidth: 16, laneHeight: 20 },
  normal: { dayWidth: 22, laneHeight: 26 },
  spacious: { dayWidth: 30, laneHeight: 34 },
};

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const HEX = /^#[0-9a-f]{6}$/i;

/** Saved data (possibly old, partial or hand-edited) + defaults = valid settings. */
export function mergeSettings(saved) {
  const d = DEFAULT_SETTINGS;
  const s = saved && typeof saved === 'object' ? saved : {};
  const colors = { ...d.customColors };
  for (const state of Object.keys(colors)) {
    if (typeof s.customColors?.[state] === 'string' && HEX.test(s.customColors[state])) colors[state] = s.customColors[state];
  }
  const text = (value, fallback) => (typeof value === 'string' && value.trim() ? value : fallback);
  return {
    colorTheme: oneOf(s.colorTheme, ['default', ...Object.keys(COLOR_PRESETS), 'custom'], d.colorTheme),
    customColors: colors,
    density: oneOf(s.density, Object.keys(DENSITIES), d.density),
    dateBasis: oneOf(s.dateBasis, ['done', 'due'], d.dateBasis),
    weekStart: oneOf(s.weekStart, ['monday', 'sunday'], d.weekStart),
    dateFormat: text(s.dateFormat, d.dateFormat),
    axisDateFormat: text(s.axisDateFormat, d.axisDateFormat),
    showTags: typeof s.showTags === 'boolean' ? s.showTags : d.showTags,
    highlightTags: typeof s.highlightTags === 'string' ? s.highlightTags : d.highlightTags,
    lastSource: typeof s.lastSource === 'string' ? s.lastSource : d.lastSource,
  };
}

/** State colors to apply, or null to keep the Obsidian theme's colors. */
export function themeColors(settings) {
  if (settings.colorTheme === 'custom') return settings.customColors;
  return COLOR_PRESETS[settings.colorTheme] ?? null;
}

let cachedPatterns = '';
let cachedMatchers = [];

/**
 * True when `tag` matches one of the comma-separated patterns (case-insensitive, "*" = anything,
 * a leading "#" is ignored). A pattern also matches the tag's nested children: "project" matches "project/x".
 */
export function isHighlightedTag(tag, patterns) {
  if (patterns !== cachedPatterns) {
    cachedPatterns = patterns;
    cachedMatchers = patterns
      .split(/[,\n]/)
      .map((p) => p.trim().replace(/^#/, ''))
      .filter(Boolean)
      .map((p) => new RegExp(`^${p.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}(?:/.*)?$`, 'iu'));
  }
  return cachedMatchers.some((re) => re.test(tag));
}
