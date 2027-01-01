<p align="center">
  <img src="https://raw.githubusercontent.com/BelalAdelDev/taskscape/master/docs/images/Taskscape Logo.png" alt="Taskscape" width="130"/>
</p>

<h1 align="center">Taskscape</h1>

<p align="center">
  <strong>See your tasks in a different perspective.</strong><br>
  Turn your Markdown task lists into interactive Gantt timelines and grouped summaries, right inside Obsidian.
</p>

<p align="center">
  <a href="#usage">Usage</a> •
  <a href="#set-up-a-chart-with-a-form">Form</a> •
  <a href="#views">Views</a> •
  <a href="#task-format">Task Format</a> •
  <a href="#settings">Settings</a> •
  <a href="#works-well-with-clockwork-tasks">Clockwork Tasks</a> •
  <a href="#installation">Installation</a>
</p>

***

Taskscape reads a task file in your vault, works out how long each task stayed open, and draws it. It is useful for habit and self-improvement task lists where you want to see what repeats, what slipped, and how long things took.

## Usage

Add a `taskscape` code block to any note:

````
```taskscape
source: TODO/Self Improve Tasks.md
```
````

With only `source`, every task and every date is shown. **All other lines are optional**:

| Parameter | What it does | Default |
| --- | --- | --- |
| `source` | Path of the task file in your vault (with or without `.md`), or a `[[wikilink]]` | required |
| `view` | `gantt` or `summary` | `gantt` |
| `count` | Show only the last N tasks (**Gantt view only**) | all |
| `range` | A quick date range, such as `last-30-days` (see [Date ranges](#date-ranges)). Can't be combined with `start` and `end` | all dates |
| `start` | Only tasks on or after this date (`YYYY-MM-DD`) | oldest task |
| `end` | Only tasks on or before this date (`YYYY-MM-DD`) | latest task |

```taskscape
source: TODO/Self Improve Tasks.md
view: summary
start: 2026-09-01
end: 2026-09-30
```

By default, dates are matched against a task's done date, or its due date if it has no done date. You can switch to the due date in the [settings](#settings). `count` keeps the last N tasks after the date filter is applied.

### Date ranges

Instead of fixed dates, `range` follows the calendar, so a note keeps showing the right period without you editing it:

| `range:` | Dates shown |
| --- | --- |
| `last-7-days` | The last 7 days, today included |
| `this-week` | The whole current week, Monday to Sunday (or Sunday to Saturday, see [Settings](#settings)) |
| `last-30-days` | The last 30 days, today included |
| `this-month` | From the 1st to the last day of the current month |
| `last-365-days` | The last 365 days, today included |
| `this-year` | From 1 January to 31 December of the current year |

*Strict* ranges (`this-week`, `this-month`, `this-year`) are calendar periods: they start on the first day of the period and cover the days still to come. The other ranges count back from today. Names are forgiving: `range: Last 30 days` and `range: this month (strict)` work too.

```taskscape
source: TODO/Self Improve Tasks.md
view: summary
range: this-month
```

## Set up a chart with a form

You don't have to remember any of the options. Add an **empty** code block:

````
```taskscape
```
````

and move the cursor out of it. Instead of an error, Taskscape shows a small form:

<p align="center">
  <img src="https://raw.githubusercontent.com/BelalAdelDev/taskscape/master/docs/demos/setup-form-demo.gif" alt="Setup Form Demo"/>
</p>

- **Note with your tasks**: start typing, and the suggestions list the notes that contain tasks. The note you used last time is filled in for you.
- **View**: Gantt or Summary.
- **Dates**: all dates, one of the [ranges](#date-ranges), or custom dates.
- **Show only the last … tasks**: optional, Gantt view only.

A live preview shows exactly what will be written. Press **Save** (or Enter in the note field) and the options are written into the block, which turns into your chart.

If the note changed while the form was open, or the block can't be edited from where it is (for example inside an embedded note), Taskscape writes nothing and shows the text to copy into the block yourself. A block that already has content is never overwritten.

## Views

### 1. Gantt View

*Gantt* draws one bar per task from its due date to its done date (or to today if it is still open).

Visualize your tasks on a timeline, track when tasks were due, when they were completed, and which ones are still pending.

> [!TIP]
> Great for spotting patterns in your daily routine and getting a feel for your current rhythm.

<p align="center">
<img src="https://raw.githubusercontent.com/BelalAdelDev/taskscape/master/docs/demos/gantt-demo.gif" alt="Gantt Demo" height="800">
</p>

- Bars are packed into the fewest possible lanes, and tasks with the same name stay on the same lane *when possible*.
- Hover a bar to see the full task name, dates, state and tags.
- **Click a bar to jump to that task in your note.** The note opens at the task and its line is selected.
- **On a phone or tablet,** tap a bar to open the task, or press and hold it to see its details.
- The chart opens scrolled to the latest dates.

### 2. Summary View

*Summary* groups repeating tasks into one row each:

> Workout legs `#daily` **×3** 🚀 2026-10-23 🏁 2026-10-26

You'll see grouped overview of recurring tasks, how often tasks appear, their date ranges, and their completion states at a glance.

> [!TIP]
> Perfect for looking back at your progress and seeing how far you've come.

<p align="center">
<img src="https://raw.githubusercontent.com/BelalAdelDev/taskscape/master/docs/demos/summary-demo.gif" height="800" alt="Summary Demo">
</p>

- ×N is how many times the task appears, 🚀 is its first done date and 🏁 is its latest done date (`open` if none is done). With the **Task date** setting on *Due date*, 🚀 is its earliest due date instead.
- Rows are sorted by name and end with small counts per state.
- **Click a task name to jump to its earliest instance in your note.**
- **Group similar** (beta) merges tasks whose names differ only slightly, such as "Workout legs" and "Workout - legs". It is off by default. Merged rows show a "variants" label: hover it (or tap it on a touch screen) to see every original name with how many times it appears.

The note **updates automatically** a moment after you save the task file.

## Task Format

Taskscape reads lines in the emoji task format used by the Tasks plugin:

```
- [ ] Read a chapter #reading 📅 2026-10-01
- [x] Workout #daily 📅 2026-10-01 ✅ 2026-10-01
- [-] Call the bank 📅 2026-10-02 ❌ 2026-10-03
```

A task's state comes from its dates and markers:

| State | Meaning |
| --- | --- |
| 🔵 pending | No ✅ or ❌ date |
| 🟢 on-time | 📅 date = ✅ date |
| 🟡 postponed | 📅 date ≠ ✅ date  |
| 🔴 cancelled | has a ❌ date |

<details>
<summary>Task icons correspond to...</summary>
✅ Done date
❌ Cancel date
📅 Due date
</details>

> [!CAUTION]
> **Nested Tasks**
> 
> Only top-level task lines (`- [ ] ...`) are read. Indented sub-tasks are ignored.


## Settings

Open **Settings → Taskscape**. Changes apply straight away to every chart that is open.

| Setting | Default | What it does |
| --- | --- | --- |
| Color theme | Match the current theme | Colors of the four task states: your theme's own, *Vivid*, *Pastel*, *Color-blind safe*, or *Custom* (pick each color yourself) |
| Chart density | Normal | How wide a day and how tall a lane is in the Gantt view |
| Task date | Done date | Which date places a task: for the `start` and `end` filters, for choosing the last `count` tasks, and for the Summary's 🚀 date. *Done date* uses the done date, or the due date if the task isn't done. *Due date* always uses the due date |
| Week starts on | Monday | First day of the week for the `this-week` range and the week markers above the Gantt chart |
| Date format | `YYYY-MM-DD` | How dates look in the Summary and in the hover details ([Moment.js format](https://momentjs.com/docs/#/displaying/format/), with a live preview) |
| Axis date format | `M/D` | How the week markers above the Gantt chart look |
| Show tags | on | Show tags as small labels in the Summary and in hover details |
| Highlighted tags | empty | Tags to emphasize |

## Works well with [Clockwork Tasks](https://community.obsidian.md/plugins/clockwork-tasks)

<p align="center">
<img src="https://raw.githubusercontent.com/BelalAdelDev/taskscape/master/docs/images/Clockwork Tasks & Taskscape.png" alt="Clockwork Tasks & Taskscape">
</p>

Creating recurring tasks by hand takes time. [Clockwork Tasks](https://community.obsidian.md/plugins/clockwork-tasks), another Obsidian plugin by me, lets you write your routines once and automatically generate their tasks each day.

Taskscape can visualize the tasks Clockwork Tasks creates, so you can build a routine and see your progress over time.

As a personal recommendation, keep daily tasks small—around 5–20 minutes. Schedule more demanding tasks two or three times a week, and consider adding days off. Find the pace that works for you: **your life, your pace**.


## Installation

From the Community plugins browser: search for **Taskscape**, install and enable.

Manually: download `main.js`, `manifest.json` and `styles.css` from the latest release, put them in `<your vault>/.obsidian/plugins/taskscape/`, then reload and enable the plugin.

<details>
<summary>Building from source</summary>

1. Clone the repository and open its directory.
2. Install the dependencies with `npm ci`.
3. Build the plugin with `npm run build` (or `npm run dev` to rebuild on every change).
4. Copy the generated `main.js`, along with `manifest.json` and `styles.css`, into `<your vault>/.obsidian/plugins/taskscape/`.

</details>

## Privacy

Taskscape makes no network requests, collects no telemetry, and only reads the task file named in the code block. Your settings, and the note you last picked in the chart form, are stored locally in the plugin's own `data.json`.

## License

[MIT](LICENSE)
