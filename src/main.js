import { MarkdownRenderChild, Notice, Plugin } from 'obsidian';
import { parseTasks } from './core/tasks';
import { renderBuilder } from './builder';
import { openTaskInNote, resolveNote } from './navigate';
import { parseBlockParams } from './core/params';
import { mergeSettings } from './core/settings';
import { TaskscapeSettingTab } from './settings-tab';
import { Tooltip } from './ui/tooltip';
import { TaskView } from './ui/view';
/** One rendered ```taskscape block: reads the task file, draws it, and redraws when the file changes. */
class TaskscapeBlock extends MarkdownRenderChild {
  tooltip = null;
  view = null;
  file = null;
  source = '';
  renderId = 0;
  constructor(plugin, blockText, el, mdContext) {
    super(el);
    this.plugin = plugin;
    this.blockText = blockText;
    this.mdContext = mdContext;
    this.box = el.createDiv({ cls: 'taskscape-root' });
  }
  onload() {
    // an empty block: offer a small form instead of an error
    if (this.blockText.trim() === '') {
      renderBuilder(this.box, { app: this.plugin.app, plugin: this.plugin, el: this.containerEl, ctx: this.mdContext });
      return;
    }
    try {
      const params = parseBlockParams(this.blockText);
      this.source = params.source;
      this.tooltip = new Tooltip(this.box);
      const plugin = this.plugin;
      this.view = new TaskView(
        this.box,
        {
          tooltip: this.tooltip,
          openTask: (task) => void this.openTask(task),
          get settings() {
            return plugin.settings;
          },
        },
        params,
      );
      this.plugin.blocks.add(this);
    } catch (err) {
      this.showMessage(errorText(err), true);
      return;
    }
    // live update when the task file changes
    this.registerEvent(
      this.plugin.app.vault.on('modify', (file) => {
        if (!this.file || file.path !== this.file.path) return;
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => void this.render(), 400);
      }),
    );
    void this.render();
  }
  onunload() {
    window.clearTimeout(this.timer);
    this.renderId++;
    this.plugin.blocks.delete(this);
    this.tooltip?.destroy();
  }
  /** Redraw with the current settings (the task file is not read again). */
  refresh() {
    this.view?.refresh();
  }
  showMessage(text, isError) {
    this.box.empty();
    this.box.createDiv({
      cls: isError ? ['ts-message', 'ts-error'] : 'ts-message',
      text: (isError ? 'Taskscape: ' : '') + text,
    });
  }
  async render() {
    const id = ++this.renderId;
    try {
      const file = resolveNote(this.plugin.app, this.source, this.mdContext.sourcePath);
      if (!file) return this.showMessage(`source file not found: ${this.source}`, true);
      this.file = file;
      const text = await this.plugin.app.vault.read(file);
      if (id !== this.renderId) return; // a newer render started
      this.view?.update(parseTasks(text));
    } catch (err) {
      this.showMessage(errorText(err), true);
    }
  }
  async openTask(task) {
    if (!this.file) return;
    try {
      await openTaskInNote(this.plugin.app, this.file, task);
    } catch (err) {
      new Notice(`Taskscape: could not open the task (${errorText(err)})`);
    }
  }
}
const errorText = (err) => (err instanceof Error ? err.message : String(err));
export default class TaskscapePlugin extends Plugin {
  settings = mergeSettings(null);
  /** Every block currently on screen. */
  blocks = new Set();
  async onload() {
    this.settings = mergeSettings(await this.loadData());
    this.addSettingTab(new TaskscapeSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor('taskscape', (source, el, ctx) => {
      ctx.addChild(new TaskscapeBlock(this, source, el, ctx));
    });
  }
  /** Remembers the note chosen in the block form, so it is offered again next time. */
  async rememberSource(source) {
    this.settings.lastSource = source;
    await this.saveData(this.settings);
  }
  async saveSettings() {
    await this.saveData(this.settings);
    this.blocks.forEach((block) => block.refresh());
  }
}
