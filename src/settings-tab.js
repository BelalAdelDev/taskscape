import { PluginSettingTab, Setting } from 'obsidian';
import { COLOR_PRESETS } from './core/settings';
import { TASK_STATES } from './core/tasks';

const MOMENT_DOCS = 'https://momentjs.com/docs/#/displaying/format/';

/** The plugin's settings page. Every change is saved at once and open charts redraw. */
export class TaskscapeSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const s = this.plugin.settings;
    containerEl.empty();

    const save = () => this.plugin.saveSettings();
    const text = (value, fallback) => value.trim() || fallback;

    /** A Moment.js format field with a live sample under the description. */
    const formatSetting = (name, desc, key, fallback) => {
      const description = createFragment((frag) => {
        frag.appendText(`${desc} `);
        frag.createEl('a', { text: 'Format reference', href: MOMENT_DOCS });
        frag.createEl('br');
        frag.appendText('Preview: ');
      });
      const sample = description.createEl('b');
      new Setting(containerEl)
        .setName(name)
        .setDesc(description)
        .addMomentFormat((format) =>
          format
            .setDefaultFormat(fallback)
            .setValue(s[key])
            .setSampleEl(sample)
            .onChange(async (value) => {
              s[key] = text(value, fallback);
              await save();
            }),
        );
    };

    new Setting(containerEl).setName('Appearance').setHeading();

    new Setting(containerEl)
      .setName('Color theme')
      .setDesc('Colors of the four task states.')
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({
            default: 'Match the current theme',
            vivid: 'Vivid',
            pastel: 'Pastel',
            colorblind: 'Color-blind safe',
            custom: 'Custom',
          })
          .setValue(s.colorTheme)
          .onChange(async (value) => {
            s.colorTheme = value;
            await save();
            this.display(); // show or hide the custom color pickers
          }),
      );

    if (s.colorTheme === 'custom') {
      for (const state of TASK_STATES) {
        new Setting(containerEl)
          .setName(`Color for ${state}`)
          .addColorPicker((picker) =>
            picker.setValue(s.customColors[state] ?? COLOR_PRESETS.vivid[state]).onChange(async (value) => {
              s.customColors[state] = value;
              await save();
            }),
          );
      }
    }

    new Setting(containerEl)
      .setName('Chart density')
      .setDesc('How wide a day is and how tall a lane is in the Gantt view.')
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ compact: 'Compact', normal: 'Normal', spacious: 'Spacious' })
          .setValue(s.density)
          .onChange(async (value) => {
            s.density = value;
            await save();
          }),
      );

    new Setting(containerEl).setName('Dates').setHeading();

    new Setting(containerEl)
      .setName('Task date')
      .setDesc(
        'Which date places a task: for the start and end filters, for choosing the last tasks, and for the Summary start date.',
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ done: 'Done date (due date if not done)', due: 'Due date' })
          .setValue(s.dateBasis)
          .onChange(async (value) => {
            s.dateBasis = value;
            await save();
          }),
      );

    new Setting(containerEl)
      .setName('Week starts on')
      .setDesc('Used by the "this week" range and for the week markers above the Gantt chart.')
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ monday: 'Monday', sunday: 'Sunday' })
          .setValue(s.weekStart)
          .onChange(async (value) => {
            s.weekStart = value;
            await save();
          }),
      );

    formatSetting('Date format', 'How dates are shown in the Summary and in hover details.', 'dateFormat', 'YYYY-MM-DD');
    formatSetting('Axis date format', 'How the week markers above the Gantt chart are shown.', 'axisDateFormat', 'M/D');

    new Setting(containerEl).setName('Tags').setHeading();

    new Setting(containerEl)
      .setName('Show tags')
      .setDesc('Show a task’s tags as small labels in the Summary and in hover details.')
      .addToggle((toggle) =>
        toggle.setValue(s.showTags).onChange(async (value) => {
          s.showTags = value;
          await save();
        }),
      );

    new Setting(containerEl)
      .setName('Highlighted tags')
      .setDesc('Tags to emphasize, separated by commas. Use * as a wildcard, for example *-cyclic, auto.')
      .addText((input) =>
        input
          .setPlaceholder('*-cyclic, auto')
          .setValue(s.highlightTags)
          .onChange(async (value) => {
            s.highlightTags = value;
            await save();
          }),
      );
  }
}
