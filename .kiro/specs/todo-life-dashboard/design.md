# Design Document: To-Do List Life Dashboard

## Overview

The To-Do List Life Dashboard is a zero-dependency, client-side productivity application delivered as three static files: `index.html`, `css/style.css`, and `js/app.js`. There is no build step, no server, and no external libraries. All state is persisted in the browser's `localStorage` API.

The application presents a single-page layout composed of five panels:

- **Greeting Panel** — displays live time, date, and a personalized greeting
- **Focus Timer** — a 25-minute Pomodoro-style countdown with start / stop / reset controls
- **Task List** — a full CRUD task manager with sorting
- **Quick Links Panel** — a saved-link launcher that opens URLs in new tabs
- **Theme Toggle** — switches between light and dark colour palettes

The design deliberately stays within the constraints of HTML5 / CSS3 / ES6+ with no dependencies, making deployment as simple as opening `index.html` in a browser or packaging it as a browser extension new-tab override.

---

## Architecture

### High-Level Structure

```
index.html          ← single HTML entry point, links CSS & JS
css/
  style.css         ← all visual styles, CSS custom properties for theming
js/
  app.js            ← all application logic (no modules, single IIFE)
```

The JavaScript is wrapped in a single self-invoking function to keep the global namespace clean. Internally the code is organised into clearly separated logical sections:

```
app.js
├── StorageService      — read / write / parse localStorage with error handling
├── StateManager        — in-memory state object + change notification
├── GreetingModule      — time/date display + name editing
├── TimerModule         — focus timer logic
├── TaskModule          — task CRUD + sorting
├── LinksModule         — links CRUD + validation
├── ThemeModule         — theme toggle + persistence
└── Bootstrap           — wires up modules, reads saved state on DOMContentLoaded
```

### Data Flow

```
User Interaction
      │
      ▼
DOM Event Handler
      │
      ▼
Module Function (pure logic)
      │
      ├──► StateManager.update()
      │          │
      │          └──► StorageService.write()
      │
      └──► DOM Render Function
```

Each module owns its own render function. State changes always go through `StateManager`, which persists to `StorageService` and then calls the module's render function. This means the DOM is always a deterministic function of the in-memory state.

### Browser Compatibility Strategy

The application uses only ES6 features available in all evergreen browsers (Chrome, Firefox, Edge, Safari) since 2017:
- `const` / `let`, arrow functions, template literals, `Array` methods (`map`, `filter`, `sort`, `find`)
- `localStorage`, `Date`, `setInterval` / `clearInterval`
- CSS custom properties, `@media (prefers-reduced-motion)`, CSS Grid and Flexbox

No transpilation or polyfills are needed. A feature-detection guard at startup checks for `localStorage` and ES6 support; if missing, a compatibility message replaces the app.

---

## Components and Interfaces

### 1. StorageService

Wraps `localStorage` with safe read / write and JSON serialisation.

```js
StorageService = {
  read(key)           → any | null       // JSON.parse with try/catch; returns null on error
  write(key, value)   → void             // JSON.stringify + setItem; catches QuotaExceededError
  remove(key)         → void
  isAvailable()       → boolean          // feature-detects localStorage
}
```

On any read error (corrupt JSON) the service returns `null` and sets a `StorageService.lastError` string. The Bootstrap function checks this and renders the appropriate warning banner.

On any write error the service dispatches a `storage-error` custom event on `document`, which the Bootstrap function listens for and renders as a non-blocking warning toast.

### 2. StateManager

Holds the single source of truth for all mutable application state.

```js
State = {
  tasks:     Task[]
  links:     Link[]
  name:      string | null
  theme:     "light" | "dark"
  sortOrder: "default" | "alphabetical" | "completed-last"
  timer: {
    remaining: number   // seconds (0–1500)
    running:   boolean
    intervalId: number | null
  }
}
```

```js
StateManager = {
  get()                   → State (reference copy)
  set(partialState)       → void  // merges + persists relevant keys + schedules render
  getTask(id)             → Task | undefined
  setTask(id, partial)    → void  // updates single task, persists, renders
  removeTask(id)          → void
  getLinks()              → Link[]
  setLink(link)           → void  // adds link, persists, renders
  removeLink(id)          → void
}
```

### 3. GreetingModule

Owns the `<header>` section. Manages the `setInterval` that ticks every 1000 ms.

```js
GreetingModule = {
  init()                  → void  // starts clock interval, attaches name-edit listeners
  render()                → void  // updates time/date/greeting DOM nodes
  getGreetingPrefix(hour) → string  // pure: "Good morning" | "Good afternoon" | "Good evening"
  formatTime(date)        → string  // pure: "HH:MM:SS"
  formatDate(date)        → string  // pure: "Thursday, 17 July 2026"
  saveName(raw)           → void  // validates, persists, re-renders
}
```

### 4. TimerModule

Owns the `<section id="focus-timer">` panel.

```js
TimerModule = {
  init()          → void   // renders initial state, attaches button listeners
  start()         → void   // sets interval, updates state.timer.running
  stop()          → void   // clears interval, updates state
  reset()         → void   // stop + restore remaining to 1500
  tick()          → void   // decrements remaining; calls onComplete if 0
  onComplete()    → void   // clears interval, shows notification
  render()        → void   // updates MM:SS display + button disabled states
  formatTime(s)   → string // pure: converts seconds to "MM:SS"
}
```

### 5. TaskModule

Owns the `<section id="task-list">` panel.

```js
TaskModule = {
  init()                    → void  // renders initial list, attaches form/sort listeners
  addTask(title)            → void  // validates, creates Task, persists, renders
  editTask(id, newTitle)    → void  // validates, updates, persists, renders
  toggleTask(id)            → void  // flips completed, persists, renders
  deleteTask(id)            → void  // removes, persists, renders
  sortTasks(tasks, order)   → Task[] // pure: returns sorted copy
  render()                  → void  // re-renders full list based on sorted state
  renderTaskItem(task)      → HTMLElement // pure DOM builder for one task row
}
```

### 6. LinksModule

Owns the `<section id="quick-links">` panel.

```js
LinksModule = {
  init()              → void  // renders initial links, attaches form listeners
  addLink(label, url) → void  // validates, creates Link, persists, renders
  deleteLink(id)      → void  // removes, persists, renders
  validateUrl(url)    → boolean // pure: checks http:// or https:// prefix
  render()            → void  // re-renders full links grid + limit enforcement
  renderLinkButton(link) → HTMLElement // pure DOM builder for one link button
}
```

### 7. ThemeModule

Manages the `data-theme` attribute on `<html>` and the toggle button.

```js
ThemeModule = {
  init()          → void  // applies persisted or default theme before first paint
  apply(theme)    → void  // sets data-theme attribute + updates button indicator
  toggle()        → void  // flips current theme, persists, calls apply()
}
```

---

## Data Models

### Task Object

```js
{
  id:        string,   // crypto.randomUUID() or Date.now().toString() fallback
  title:     string,   // 1–200 chars
  completed: boolean,  // false on creation
  createdAt: number    // Date.now() — Unix ms timestamp
}
```

### Link Object

```js
{
  id:    string,  // crypto.randomUUID() or Date.now().toString() fallback
  label: string,  // 1–100 chars
  url:   string   // must start with http:// or https://, max 2048 chars
}
```

### localStorage Key Schema

| Key                      | Type                                          | Default        |
|--------------------------|-----------------------------------------------|----------------|
| `tld:tasks`              | `Task[]` serialized as JSON array             | `[]`           |
| `tld:links`              | `Link[]` serialized as JSON array             | `[]`           |
| `tld:name`               | `string` (JSON string)                        | `null`         |
| `tld:theme`              | `"light"` or `"dark"` (JSON string)           | `"light"`      |
| `tld:sortOrder`          | `"default"` \| `"alphabetical"` \| `"completed-last"` | `"default"` |

All keys use the `tld:` namespace prefix to avoid collisions with other content on the same origin.

### State Restoration on Load

The `Bootstrap.init()` function runs on `DOMContentLoaded` and:

1. Calls `ThemeModule.init()` first (applies theme before any content paint — avoids flash)
2. Reads all five storage keys via `StorageService`
3. Validates each parsed value (type checks, constraint checks)
4. Falls back to safe defaults for any invalid value
5. Populates `StateManager` with resolved state
6. Calls `GreetingModule.init()`, `TimerModule.init()`, `TaskModule.init()`, `LinksModule.init()`

---

## CSS Architecture

### Custom Property (Variable) System

All theme-sensitive values are expressed as CSS custom properties on `:root` or `[data-theme="dark"]`:

```css
/* Light theme (default) */
:root {
  --color-bg:          #f5f5f5;
  --color-surface:     #ffffff;
  --color-text:        #1a1a1a;
  --color-text-muted:  #6b7280;
  --color-primary:     #2563eb;
  --color-primary-hover: #1d4ed8;
  --color-border:      #e5e7eb;
  --color-danger:      #dc2626;
  --color-success:     #16a34a;
  --color-focus-ring:  #2563eb;

  --font-base:         'Segoe UI', system-ui, -apple-system, sans-serif;
  --font-size-base:    1rem;       /* 16px */
  --line-height-base:  1.6;
  --spacing-unit:      8px;
  --border-radius:     6px;
  --transition-speed:  200ms;
}

/* Dark theme */
[data-theme="dark"] {
  --color-bg:          #111827;
  --color-surface:     #1f2937;
  --color-text:        #f9fafb;
  --color-text-muted:  #9ca3af;
  --color-primary:     #3b82f6;
  --color-primary-hover: #60a5fa;
  --color-border:      #374151;
  --color-danger:      #f87171;
  --color-success:     #4ade80;
  --color-focus-ring:  #3b82f6;
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0ms !important;
    transition-duration: 0ms !important;
  }
}
```

### Layout

The page uses CSS Grid at the top level. On wide viewports the panels sit in a two-column layout; on narrow viewports (≤ 768 px) they stack vertically:

```css
.dashboard-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: calc(var(--spacing-unit) * 3);
}

@media (max-width: 768px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}
```

### Focus Indicators

All focusable elements use a visible ring derived from `--color-focus-ring` with at least 2 px outline width to meet WCAG 2.1 AA success criterion 2.4.7.

---

## HTML Structure Overview

```html
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Life Dashboard</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header id="greeting-panel" role="banner">
    <!-- time, date, greeting, name input -->
  </header>

  <main>
    <section id="focus-timer" aria-labelledby="timer-heading">
      <h2 id="timer-heading">Focus Timer</h2>
      <!-- MM:SS display, start/stop/reset buttons -->
    </section>

    <div class="dashboard-grid">
      <section id="task-list" aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Tasks</h2>
        <!-- sort selector, add-task form, task items -->
      </section>

      <section id="quick-links" aria-labelledby="links-heading">
        <h2 id="links-heading">Quick Links</h2>
        <!-- add-link form, links grid -->
      </section>
    </div>
  </main>

  <footer role="contentinfo">
    <button id="theme-toggle" aria-label="Switch to dark theme">
      <!-- sun/moon icon -->
    </button>
  </footer>

  <div id="toast-container" aria-live="polite" aria-atomic="true"></div>
  <div id="loading-indicator" aria-hidden="true" hidden></div>

  <script src="js/app.js"></script>
</body>
</html>
```

Key semantic choices:
- `<header>` for the greeting panel — it is the page-level banner
- `<main>` wraps all primary content
- `<section>` with `aria-labelledby` for each named panel
- `<footer>` holds the theme toggle (page-level utility)
- `aria-live="polite"` toast container for non-blocking messages
- `data-theme` on `<html>` so CSS custom-property overrides cascade globally

---

## Error Handling

### localStorage Unavailable

Detected in `Bootstrap.init()` via `StorageService.isAvailable()`. If unavailable:
- A persistent warning banner renders at the top of the page
- `StateManager` operates entirely in-memory
- All module functions continue working normally — they call `StorageService.write()` which silently no-ops

### Corrupt Stored Data

When `StorageService.read()` catches a `JSON.parse` error:
- Returns `null` for that key
- `Bootstrap.init()` treats `null` as "use default"
- A non-blocking toast shows: "Some saved data could not be read and was reset."

### Storage Quota Exceeded

`StorageService.write()` catches `QuotaExceededError` / `DOMException`:
- Dispatches `storage-error` custom event
- `Bootstrap` listener renders a toast: "Storage full — changes may not be saved."
- In-memory state is still updated; the UI remains functional

### Timer Edge Cases

- If `start()` is called while `state.timer.running === true`, the call is a no-op (guards against duplicate intervals)
- `tick()` guards: if `remaining` is already 0, it clears the interval without decrementing further

### Task / Link Validation

All user-input strings are trimmed before validation. Empty or whitespace-only strings are rejected with inline error messages rendered adjacent to the relevant input field. No `alert()` is used for validation errors — only inline DOM messages.

### Unsupported Browser

`Bootstrap.init()` runs a feature check before any other logic:

```js
if (typeof localStorage === 'undefined' || typeof Promise === 'undefined') {
  document.body.innerHTML = '<p class="compat-warning">Your browser is not supported...</p>';
  return;
}
```

---

## Testing Strategy

### Dual Testing Approach

The project uses two complementary test layers:

1. **Unit / example tests** — verify specific behaviours, edge cases, and error conditions with concrete inputs
2. **Property-based tests** — verify universal properties that must hold for all valid inputs (using a PBT library)

**PBT Library**: [fast-check](https://fast-check.dev/) (TypeScript/JavaScript, well-maintained, runs in Node and browsers)

Each property test runs a minimum of **100 iterations** with randomly generated inputs.

### Unit Test Coverage Targets

- `StorageService` — read/write/error paths
- `GreetingModule.getGreetingPrefix(hour)` — all four time ranges
- `GreetingModule.formatTime(date)` / `formatDate(date)` — formatting edge cases
- `TimerModule.formatTime(seconds)` — boundary values (0, 60, 1500)
- `TaskModule.sortTasks(tasks, order)` — each sort order with mixed data
- `LinksModule.validateUrl(url)` — valid and invalid URL patterns
- `Bootstrap` — corrupt storage, unavailable storage, default-state restoration

### Property-Based Test Configuration

Each property test is tagged with a comment:

```js
// Feature: todo-life-dashboard, Property N: <property_text>
```

Minimum iterations: 100 per property (fast-check default is 100, configurable via `{ numRuns: 100 }`).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: State Persistence Round-Trip — Tasks

*For any* array of Task objects, writing the array to `StorageService` under `tld:tasks` and then reading it back should produce an array that is deeply equal to the original (same ids, titles, completion states, and timestamps).

**Validates: Requirements 3.1, 3.6**

---

### Property 2: State Persistence Round-Trip — Links

*For any* array of Link objects, writing the array to `StorageService` under `tld:links` and then reading it back should produce an array that is deeply equal to the original (same ids, labels, and URLs).

**Validates: Requirements 3.2, 3.6**

---

### Property 3: State Persistence Round-Trip — Name

*For any* valid name string (length between 1 and 50 characters inclusive), calling `saveName()` and then reading `tld:name` from storage should return exactly the submitted string.

**Validates: Requirements 3.3, 4.9, 4.10**

---

### Property 4: Corrupt Storage Resets to Default

*For any* non-parseable string stored under any of the five application storage keys, calling `Bootstrap.init()` should result in the corresponding in-memory state being set to its safe default value (`[]` for tasks/links, `null` for name, `"light"` for theme, `"default"` for sort order), and no uncaught exception should be thrown.

**Validates: Requirements 3.8**

---

### Property 5: Time Formatting Always Produces HH:MM:SS

*For any* valid `Date` object, `GreetingModule.formatTime(date)` should return a string that matches the pattern `^\d{2}:\d{2}:\d{2}$` with each component representing the correct hours, minutes, and seconds extracted from the date.

**Validates: Requirements 4.1**

---

### Property 6: Date Formatting Always Includes Weekday, Day, Month, Year

*For any* valid `Date` object, `GreetingModule.formatDate(date)` should return a string containing the full weekday name, the numeric day, the full month name, and the four-digit year — in that order.

**Validates: Requirements 4.2**

---

### Property 7: Greeting Prefix Is Correct for Any Hour

*For any* integer hour in the range [0, 23], `GreetingModule.getGreetingPrefix(hour)` should return `"Good morning"` if the hour is in [5, 11], `"Good afternoon"` if the hour is in [12, 17], and `"Good evening"` if the hour is in [0, 4] or [18, 23].

**Validates: Requirements 4.3, 4.4, 4.5, 4.6**

---

### Property 8: Greeting Contains Saved Name

*For any* valid name string saved in state, the full greeting string rendered by `GreetingModule.render()` should contain that exact name as a substring following the greeting prefix and a comma-space separator.

**Validates: Requirements 4.7**

---

### Property 9: Name Validation Rejects Invalid Input

*For any* string with length 0 (empty) or length greater than 50, calling `GreetingModule.saveName()` should reject the input: the storage value for `tld:name` should remain unchanged, and the function should return a falsy result or set an error indicator.

**Validates: Requirements 4.11**

---

### Property 10: Timer Tick Decrements by Exactly One

*For any* timer `remaining` value greater than 0, calling `TimerModule.tick()` exactly once should decrease `state.timer.remaining` by exactly 1, leaving all other timer state fields unchanged.

**Validates: Requirements 5.2, 5.3**

---

### Property 11: Timer Reset Always Restores Initial State

*For any* timer state (any `remaining` value, any `running` value), calling `TimerModule.reset()` should always produce `state.timer.remaining === 1500` and `state.timer.running === false`, regardless of the prior state.

**Validates: Requirements 5.5**

---

### Property 12: Idempotent Timer Start

*For any* already-running timer state (where `state.timer.running === true` and `state.timer.intervalId` is set), calling `TimerModule.start()` again should leave the timer state identical to what it was before — the `remaining` value, `running` flag, and `intervalId` should all be unchanged, and no additional interval should be registered.

**Validates: Requirements 5.9**

---

### Property 13: Task Title Validation Accepts Valid Lengths, Rejects Invalid

*For any* string with length in [1, 200], `TaskModule.addTask()` should successfully create a new task and add it to `state.tasks`. For any string with length 0 or length greater than 200, `TaskModule.addTask()` should reject the input and leave `state.tasks` unchanged.

**Validates: Requirements 6.1, 6.2**

---

### Property 14: Task IDs Are Globally Unique

*For any* sequence of N task additions (N ≥ 2), all `task.id` values in the resulting `state.tasks` array should be pairwise distinct — no two tasks should share the same identifier.

**Validates: Requirements 6.3**

---

### Property 15: Completion Toggle Is an Involution

*For any* task in the task list, calling `TaskModule.toggleTask(id)` twice in succession should restore `task.completed` to its original value — the double toggle is equivalent to a no-op on the `completed` field.

**Validates: Requirements 6.7**

---

### Property 16: Task Deletion Removes Task from State

*For any* non-empty task list and any valid task `id` present in that list, calling `TaskModule.deleteTask(id)` should result in `state.tasks` containing no task with that `id`, and the length of `state.tasks` should decrease by exactly 1.

**Validates: Requirements 6.8**

---

### Property 17: sortTasks Produces Correctly Ordered Output for Any Order

*For any* array of Task objects:
- When `order` is `"alphabetical"`, the result should be sorted such that for every adjacent pair, `result[i].title.toLowerCase() <= result[i+1].title.toLowerCase()`.
- When `order` is `"completed-last"`, the result should be sorted such that no completed task (`completed === true`) appears at a lower index than any incomplete task (`completed === false`).
- When `order` is `"default"`, the result should be sorted in ascending `createdAt` order.
- In all cases, `sortTasks` should return a new array and not mutate the original input.

**Validates: Requirements 6.9, 6.10, 6.11**

---

### Property 18: URL Validation Accepts http/https, Rejects All Others

*For any* string that begins with `http://` or `https://` (case-sensitive), `LinksModule.validateUrl()` should return `true`. For any string that does not begin with either of those prefixes (including empty strings, relative paths, `ftp://`, `//`, or strings starting with spaces), `validateUrl()` should return `false`.

**Validates: Requirements 7.3**

---

### Property 19: Link Deletion Removes Link from State

*For any* non-empty links list and any valid link `id` present in that list, calling `LinksModule.deleteLink(id)` should result in `state.links` containing no link with that `id`, and the length of `state.links` should decrease by exactly 1.

**Validates: Requirements 7.6**
