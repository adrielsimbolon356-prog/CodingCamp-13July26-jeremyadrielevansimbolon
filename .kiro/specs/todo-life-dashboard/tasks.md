# Implementation Plan: To-Do List Life Dashboard

## Overview

Build a zero-dependency, client-side productivity dashboard delivered as three static files (`index.html`, `css/style.css`, `js/app.js`). The implementation progresses from scaffolding → core services → individual modules → styling → accessibility → error handling → tests, each step wiring into the previous.

## Tasks

- [x] 1. Project scaffolding — HTML skeleton and file structure
  - [x] 1.1 Create `index.html` with full semantic HTML5 skeleton
    - Add `<!DOCTYPE html>`, `<html lang="en" data-theme="light">`, `<head>` with charset, viewport, title, and `<link rel="stylesheet" href="css/style.css">`
    - Add `<header id="greeting-panel" role="banner">` containing placeholder elements for clock (`<span id="clock">`), date (`<span id="date">`), greeting (`<h1 id="greeting">`), and name-edit input
    - Add `<main>` containing `<section id="focus-timer" aria-labelledby="timer-heading">` with `<h2 id="timer-heading">Focus Timer</h2>`, `<div id="timer-display">25:00</div>`, and three buttons: `#btn-start`, `#btn-stop`, `#btn-reset`
    - Add `.dashboard-grid` div inside `<main>` containing `<section id="task-list" aria-labelledby="tasks-heading">` and `<section id="quick-links" aria-labelledby="links-heading">`, each with matching `<h2>` headings
    - Add task-list internals: sort `<select id="sort-order">` with three `<option>` values, `<form id="add-task-form">` with text input and submit button, and `<ul id="task-items">`
    - Add quick-links internals: `<form id="add-link-form">` with label input, URL input, and submit button, and `<div id="links-grid">`
    - Add `<footer role="contentinfo">` with `<button id="theme-toggle" aria-label="Switch to dark theme">`
    - Add `<div id="toast-container" aria-live="polite" aria-atomic="true"></div>` and `<div id="loading-indicator" aria-hidden="true" hidden></div>`
    - Add `<script src="js/app.js"></script>` as last child of `<body>`
    - _Requirements: 1.1, 1.2, 2.1_
  - [x] 1.2 Create `css/style.css` with CSS custom properties baseline
    - Define `:root` block with all light-theme variables: `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-primary`, `--color-primary-hover`, `--color-border`, `--color-danger`, `--color-success`, `--color-focus-ring`, `--font-base`, `--font-size-base: 1rem`, `--line-height-base: 1.6`, `--spacing-unit: 8px`, `--border-radius: 6px`, `--transition-speed: 200ms`
    - Define `[data-theme="dark"]` block overriding all colour variables to dark-palette values from design
    - Add `@media (prefers-reduced-motion: reduce)` block setting `animation-duration: 0ms !important` and `transition-duration: 0ms !important` on `*, *::before, *::after`
    - Apply `font-family: var(--font-base)`, `font-size: var(--font-size-base)`, `line-height: var(--line-height-base)`, and `background-color: var(--color-bg)` to `body`
    - _Requirements: 8.2, 8.3, 9.1, 9.6, 9.7_
  - [x] 1.3 Create `js/app.js` with top-level IIFE shell
    - Wrap entire file in `(function() { 'use strict'; /* modules go here */ })();`
    - Add section-divider comments for each module: `// === StorageService ===`, `// === StateManager ===`, `// === ThemeModule ===`, `// === GreetingModule ===`, `// === TimerModule ===`, `// === TaskModule ===`, `// === LinksModule ===`, `// === Bootstrap ===`
    - _Requirements: 1.1, 1.3, 1.4_


- [x] 2. Implement `StorageService`
  - [x] 2.1 Write `StorageService` object inside the IIFE
    - Implement `isAvailable()`: attempt `localStorage.setItem('tld:probe', '1')` inside try/catch; return `true` on success, `false` on any exception
    - Implement `read(key)`: call `localStorage.getItem(key)`, pass result to `JSON.parse` inside try/catch; on error set `StorageService.lastError = e.message` and return `null`; on success return parsed value
    - Implement `write(key, value)`: call `JSON.stringify(value)` then `localStorage.setItem(key, ...)` inside try/catch; on `DOMException` or `QuotaExceededError` dispatch `new CustomEvent('storage-error', { detail: e.message })` on `document`
    - Implement `remove(key)`: call `localStorage.removeItem(key)` inside try/catch; swallow errors silently
    - _Requirements: 1.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7_
  


- [x] 3. Implement `StateManager`
  - [x] 3.1 Write `StateManager` object with initial state shape and accessors
    - Define the `State` object literal with fields: `tasks: []`, `links: []`, `name: null`, `theme: "light"`, `sortOrder: "default"`, `timer: { remaining: 1500, running: false, intervalId: null }`
    - Implement `get()` returning a shallow reference to the state object
    - Implement `set(partialState)` merging `partialState` into `State` using `Object.assign`; persist theme/sortOrder/name/tasks/links to their respective `tld:` storage keys via `StorageService.write()` only for keys present in `partialState`
    - Implement `getTask(id)` using `State.tasks.find(t => t.id === id)`
    - Implement `setTask(id, partial)` finding the task by id, merging partial fields with `Object.assign`, calling `StorageService.write('tld:tasks', State.tasks)`
    - Implement `removeTask(id)` filtering `State.tasks` then persisting
    - Implement `getLinks()` returning `State.links`
    - Implement `setLink(link)` pushing the new link into `State.links` then persisting
    - Implement `removeLink(id)` filtering `State.links` then persisting
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_


- [x] 4. Implement `ThemeModule` (must execute before first paint)
  - [x] 4.1 Write `ThemeModule` object with `init`, `apply`, and `toggle`
    - Implement `apply(theme)`: set `document.documentElement.setAttribute('data-theme', theme)`; update `#theme-toggle` `aria-label` to `"Switch to dark theme"` when theme is `"light"` and `"Switch to light theme"` when `"dark"`; update the button's inner text/icon (`☀️` for light, `🌙` for dark)
    - Implement `init()`: read `StorageService.read('tld:theme')`; if value is `"light"` or `"dark"` use it, otherwise default to `"light"`; call `apply(resolved)`; attach `click` listener on `#theme-toggle` that calls `toggle()`
    - Implement `toggle()`: read current theme from `document.documentElement.dataset.theme`; compute the opposite; call `StateManager.set({ theme: opposite })`; call `apply(opposite)`
    - Ensure `ThemeModule.init()` is the **first** call inside `Bootstrap.init()` to prevent flash of wrong theme
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_


- [~] 5. Implement `GreetingModule`
  - [x] 5.1 Write pure helper functions `formatTime`, `formatDate`, and `getGreetingPrefix`
    - Implement `formatTime(date)`: extract `getHours()`, `getMinutes()`, `getSeconds()`; pad each to 2 digits with `String.padStart(2, '0')`; return `"HH:MM:SS"` string
    - Implement `formatDate(date)`: use `date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })` or manually compose from date parts; return format matching `"Thursday, 17 July 2026"`
    - Implement `getGreetingPrefix(hour)`: return `"Good morning"` if `hour >= 5 && hour <= 11`; `"Good afternoon"` if `hour >= 12 && hour <= 17`; `"Good evening"` for all other values (0–4 and 18–23)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  
  - [-] 5.5 Write `GreetingModule.render` and `saveName`
    - Implement `render()`: query `#clock`, `#date`, `#greeting`; set `#clock.textContent = formatTime(new Date())`; set `#date.textContent = formatDate(new Date())`; compose greeting from `getGreetingPrefix(hour)` plus `, ${name}` if `StateManager.get().name` is set; set `#greeting.textContent`
    - Implement `saveName(raw)`: trim `raw`; if length is 0 or > 50 show error message in `#name-error` span and return `false`; otherwise call `StateManager.set({ name: trimmed })`; clear error; call `render()`; return `true`
    - _Requirements: 4.7, 4.8, 4.9, 4.10, 4.11_
 
  - [-] 5.8 Wire `GreetingModule.init`
    - Implement `init()`: call `render()`; start `setInterval(() => render(), 1000)`; attach `keydown` listener on name input for Enter key → `saveName(input.value)`; attach `blur` listener on name input → `saveName(input.value)`; pre-populate name input from `StateManager.get().name`
    - _Requirements: 4.1, 4.9, 4.10_


- [~] 6. Implement `TimerModule`
  - [x] 6.1 Write pure helper `TimerModule.formatTime(seconds)` and `render`
    - Implement `formatTime(s)`: compute `Math.floor(s / 60)` for minutes and `s % 60` for seconds; pad both to 2 digits; return `"MM:SS"`
    - Implement `render()`: query `#timer-display` and set its `textContent` to `formatTime(StateManager.get().timer.remaining)`; set `#btn-start.disabled = state.timer.running`; set `#btn-stop.disabled = !state.timer.running`; set `#btn-reset.disabled = false`
    - _Requirements: 5.1, 5.7, 5.8_
   - [-] 6.5 Write `TimerModule.start`, `stop`, `reset`, `tick`, `onComplete`, and `init`
    - Implement `tick()`: guard `if (State.timer.remaining <= 0) { clearInterval(State.timer.intervalId); return; }`; decrement `State.timer.remaining` by 1; call `render()`; if remaining reaches 0 call `onComplete()`
    - Implement `onComplete()`: `clearInterval(State.timer.intervalId)`; set `State.timer.running = false`; call `render()`; dispatch an in-page notification (update `#timer-display` or show a toast message) — do **not** use `window.alert`
    - Implement `start()`: guard `if (State.timer.running) return;`; set `State.timer.intervalId = setInterval(() => tick(), 1000)`; set `State.timer.running = true`; call `render()`
    - Implement `stop()`: `clearInterval(State.timer.intervalId)`; set `State.timer.running = false`; set `State.timer.intervalId = null`; call `render()`
    - Implement `reset()`: call `stop()`; set `State.timer.remaining = 1500`; call `render()`
    - Implement `init()`: call `render()`; attach `click` on `#btn-start` → `start()`; attach `click` on `#btn-stop` → `stop()`; attach `click` on `#btn-reset` → `reset()`
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10_


- [x] 7. Implement `TaskModule`
  - [x] 7.1 Write `TaskModule.sortTasks` and `renderTaskItem`
    - Implement `sortTasks(tasks, order)`: create a shallow copy `[...tasks]`; if `order === "alphabetical"` sort by `a.title.toLowerCase() <= b.title.toLowerCase()`; if `order === "completed-last"` sort so `completed === false` items precede `completed === true` items, preserving `createdAt` order within each group; if `order === "default"` sort ascending by `createdAt`; return the sorted copy without mutating the input
    - Implement `renderTaskItem(task)`: create a `<li>` element containing: a checkbox input with `data-id` attribute and `checked` state reflecting `task.completed`; a `<span>` for the title with `class="task-title"` and `style="text-decoration: line-through"` if completed; an edit `<button>` with `aria-label="Edit task"`; a delete `<button>` with `aria-label="Delete task"`; return the element
    - _Requirements: 6.3, 6.7, 6.9, 6.10, 6.11_
 
  - [-] 7.3 Write `TaskModule.addTask` and `deleteTask`
    - Implement `addTask(title)`: trim title; if empty show inline error in `#task-error` and return; if length > 200 show inline error and return; generate `id` via `(crypto.randomUUID ? crypto.randomUUID() : Date.now().toString())`; create Task object `{ id, title: trimmed, completed: false, createdAt: Date.now() }`; call `StateManager.set({ tasks: [...State.tasks, newTask] })`; clear `#add-task-input`; clear `#task-error`; call `render()`
    - Implement `deleteTask(id)`: call `StateManager.removeTask(id)`; call `render()`
    - _Requirements: 6.1, 6.2, 6.3, 6.8_
 
  - [~] 7.6 Write `TaskModule.editTask` and `toggleTask`
    - Implement `toggleTask(id)`: get task via `StateManager.getTask(id)`; call `StateManager.setTask(id, { completed: !task.completed })`; call `render()`
    - Implement `editTask(id, newTitle)`: trim newTitle; if empty restore original title and return; call `StateManager.setTask(id, { title: trimmed })`; call `render()`
    - _Requirements: 6.4, 6.5, 6.6, 6.7_
  
  - [~] 7.9 Write `TaskModule.render` and `init`
    - Implement `render()`: get sorted tasks via `sortTasks(State.tasks, State.sortOrder)`; clear `#task-items`; for each task call `renderTaskItem(task)` and append to `#task-items`; attach `change` event on each checkbox calling `toggleTask`; attach `click` on each edit button entering edit-mode (replace title span with `<input>` pre-populated with title, bind Enter → `editTask`, Escape → restore); attach `click` on each delete button calling `deleteTask`
    - Implement `init()`: read sort order from `StateManager.get().sortOrder`; set `#sort-order` select value; attach `submit` listener on `#add-task-form` → prevent default → `addTask(input.value)`; attach `change` listener on `#sort-order` → `StateManager.set({ sortOrder: select.value })` → `render()`; call `render()`
    - _Requirements: 6.4, 6.5, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 6.13_


- [x] 8. Implement `LinksModule`
  - [x] 8.1 Write `LinksModule.validateUrl` and `renderLinkButton`
    - Implement `validateUrl(url)`: return `url.startsWith('http://') || url.startsWith('https://')` — case-sensitive check; return `false` for empty strings, relative paths, `ftp://`, `//`, or leading whitespace
    - Implement `renderLinkButton(link)`: create a `<div>` container with a `<button>` whose `textContent` is `link.label` and `data-id` attribute; add a separate delete `<button>` with `aria-label="Delete link"` and `data-id`; return the container element
    - _Requirements: 7.1, 7.3, 7.4, 7.5_
  
  - [x] 8.3 Write `LinksModule.addLink` and `deleteLink`
    - Implement `addLink(label, url)`: trim both inputs; if label is empty show error adjacent to label field and return; if url is empty show error adjacent to url field and return; if `!validateUrl(url)` show error adjacent to url field and return; if `State.links.length >= 50` show limit-reached inline message and return; generate id; call `StateManager.setLink({ id, label: trimmedLabel, url: trimmedUrl })`; clear form inputs and errors; call `render()`
    - Implement `deleteLink(id)`: call `StateManager.removeLink(id)`; call `render()`
    - _Requirements: 7.1, 7.2, 7.3, 7.6, 7.7_
 
  - [x] 8.5 Write `LinksModule.render` and `init`
    - Implement `render()`: clear `#links-grid`; for each link in `State.links` call `renderLinkButton(link)` and append; attach `click` on each link button → `window.open(link.url, '_blank')`; attach `click` on each delete button → `deleteLink(id)`; if `State.links.length >= 50` show `#links-limit-msg` and set `#add-link-form` fields to `disabled`, otherwise hide message and re-enable form
    - Implement `init()`: call `render()`; attach `submit` listener on `#add-link-form` → prevent default → `addLink(labelInput.value, urlInput.value)`
    - _Requirements: 7.4, 7.5, 7.6, 7.7_


- [x] 9. Checkpoint — wire Bootstrap and verify all modules load
  - Ensure all tests pass, ask the user if questions arise.
  - [x] 9.1 Write `Bootstrap.init` and the unsupported-browser guard
    - Add feature-detection block at the top of `Bootstrap.init()`: `if (typeof localStorage === 'undefined' || typeof Promise === 'undefined') { document.body.innerHTML = '<p class="compat-warning">Your browser is not supported. Please upgrade to a modern browser.</p>'; return; }`
    - Call `ThemeModule.init()` first
    - Call `StorageService.isAvailable()`; if unavailable render a persistent `<div class="banner-warning">` at the top of `<body>` explaining storage is unavailable; set a flag so `StorageService.write` no-ops
    - Read all five storage keys: `tld:tasks`, `tld:links`, `tld:name`, `tld:theme`, `tld:sortOrder`; for each key validate type (`Array` for tasks/links, `string` for others); use safe defaults for any `null` or invalid value; if `StorageService.lastError` was set after any read, show a toast "Some saved data could not be read and was reset."
    - Call `StateManager.set(restoredState)` with all five resolved values
    - Call `GreetingModule.init()`, `TimerModule.init()`, `TaskModule.init()`, `LinksModule.init()`
    - Add `document.addEventListener('storage-error', e => showToast('Storage full — changes may not be saved.'))` listener
    - Add `document.addEventListener('DOMContentLoaded', Bootstrap.init)` at the bottom of the IIFE
    - _Requirements: 2.3, 3.6, 3.7, 3.8, 10.1_
  


- [x] 10. Layout and responsive CSS
  - [~] 10.1 Add layout CSS for dashboard grid and panels
    - Style `body` with `margin: 0`, `padding: calc(var(--spacing-unit) * 2)`, `background: var(--color-bg)`, `color: var(--color-text)`
    - Style `header#greeting-panel` with `padding: calc(var(--spacing-unit) * 3)`, `background: var(--color-surface)`, `border-radius: var(--border-radius)`, `margin-bottom: calc(var(--spacing-unit) * 3)`
    - Add `.dashboard-grid { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--spacing-unit) * 3); }`
    - Add `@media (max-width: 768px) { .dashboard-grid { grid-template-columns: 1fr; } }` for single-column stacking
    - Style each `section` panel with `background: var(--color-surface)`, `border-radius: var(--border-radius)`, `padding: calc(var(--spacing-unit) * 3)`, `border: 1px solid var(--color-border)`
    - Ensure `#focus-timer` spans full width above the grid
    - Add responsive `padding` and `font-size` adjustments for viewports between 320 px and 1920 px to prevent overflow or horizontal scroll
    - _Requirements: 9.2, 9.3_
  - [~] 10.2 Add CSS for typography, buttons, forms, and task/link items
    - Apply heading scale: `h1` at `1.75rem`, `h2` at `1.25rem`, `h3` at `1rem`; ensure at least 4 px size difference between adjacent levels
    - Style `button` with `background: var(--color-primary)`, `color: #fff`, `border: none`, `border-radius: var(--border-radius)`, `padding: 6px 14px`, `cursor: pointer`, `transition: background var(--transition-speed)`; hover state uses `--color-primary-hover`; `button:disabled` uses muted colours and `cursor: not-allowed`
    - Style `input` and `select` with `border: 1px solid var(--color-border)`, `border-radius: var(--border-radius)`, `padding: 6px 10px`, `font-size: var(--font-size-base)`, `background: var(--color-bg)`, `color: var(--color-text)`
    - Style `#task-items` as `list-style: none; padding: 0; margin: 0` with each `li` using flexbox to align checkbox, title, and action buttons
    - Style `#links-grid` as CSS Grid with `grid-template-columns: repeat(auto-fill, minmax(120px, 1fr))` and gap
    - Style `.task-title.completed` with `text-decoration: line-through; color: var(--color-text-muted)`
    - Add `.error-msg { color: var(--color-danger); font-size: 0.875rem; margin-top: 4px; }`
    - _Requirements: 9.1, 9.2_


- [~] 11. Accessibility polish
  - [-] 11.1 Add ARIA attributes, focus indicators, and `prefers-reduced-motion` coverage
    - Audit all icon-only buttons and add `aria-label` text: `#btn-start` → `"Start timer"`, `#btn-stop` → `"Stop timer"`, `#btn-reset` → `"Reset timer"`, each task's edit button → `"Edit task: {title}"`, each task's delete button → `"Delete task: {title}"`, each link's delete button → `"Delete link: {label}"`
    - Add CSS focus indicator for all focusable elements: `:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: 2px; }` ensuring the 3:1 contrast ratio between outline and adjacent background
    - Ensure `#toast-container` has `aria-live="polite"` and `aria-atomic="true"` (already in HTML); implement `showToast(msg, duration = 3000)` function that creates a `<div class="toast">` with `role="status"`, appends it to `#toast-container`, and removes it after `duration` ms
    - Verify `@media (prefers-reduced-motion: reduce)` in `style.css` sets all `animation-duration` and `transition-duration` to `0ms !important`; confirm no JS-driven animations bypass this
    - Add `id="name-input"` with matching `<label for="name-input">Your name</label>` in the greeting panel
    - _Requirements: 9.4, 9.5, 9.6, 9.7_


- [x] 12. Error handling — toast system and edge case guards
  - [~] 12.1 Implement the `showToast` helper and storage-error banner
    - Implement `showToast(message, duration = 4000)` inside the IIFE (accessible to all modules): create `<div class="toast" role="status">` with `textContent = message`; append to `#toast-container`; after `duration` ms remove it; ensure the container uses `aria-live="polite"` so screen readers announce toasts
    - Implement `showBanner(message)` for persistent warnings (localStorage unavailable): create `<div class="banner-warning" role="alert">` and `prepend` it to `<body>`; do not auto-dismiss
    - Ensure `StorageService.write` error handler calls `showToast('Storage full — changes may not be saved.')`
    - Ensure `Bootstrap.init` corrupt-data detection calls `showToast('Some saved data could not be read and was reset.')`
    - Ensure storage-unavailable path calls `showBanner('Local storage is unavailable. Changes will not be saved after refresh.')`
    - Add CSS for `.toast` (position fixed, bottom right, `background: var(--color-surface)`, `border: 1px solid var(--color-border)`, padding, border-radius, subtle shadow, max 300px wide) and `.banner-warning` (full-width top bar, `background: var(--color-danger)`, `color: #fff`, padding)
    - _Requirements: 3.7, 3.8, 2.3_
  - [~] 12.2 Add loading indicator logic for slow initial render
    - Show `#loading-indicator` (remove `hidden` attribute) synchronously in a `<script>` block or at the very start of `Bootstrap.init()` before any async-like work
    - Hide `#loading-indicator` (add `hidden` attribute back) at the end of `Bootstrap.init()` after all modules have initialised
    - Style `#loading-indicator` as a centered `"Loading…"` text or spinner overlay using CSS
    - _Requirements: 10.4_


- [x] 13. Checkpoint — final integration verification
  - Ensure all tests pass, ask the user if questions arise.
  - [~] 13.1 Create `tests/run-tests.html` with all property-based and unit tests
    - Create `tests/run-tests.html`: load fast-check via CDN script tag; load `../js/app.js`; in a `<script>` block expose the module functions needed for testing (or re-export them by temporarily removing the IIFE wrapper for test build, or expose via a `window.__testExports` object set inside the IIFE when `window.__TEST_MODE__ === true`)
    - Add unit tests for: `GreetingModule.getGreetingPrefix` for all boundary hours (0, 4, 5, 11, 12, 17, 18, 23); `TimerModule.formatTime` for 0, 60, 1499, 1500 seconds; `LinksModule.validateUrl` for ~10 valid and invalid URL samples; `TaskModule.sortTasks` for each sort order
    - Add all 19 property-based tests using `fc.assert(fc.property(...))` with `{ numRuns: 100 }`, each annotated with `// Feature: todo-life-dashboard, Property N: <description>`
    - Display pass/fail results in the HTML page (no test runner needed — use `console.assert` or a simple `<pre>` output div)
    - _Requirements: design testing strategy_
  
    - _Requirements: 3.6, 5.1, 8.4, 8.5_


## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build.
- Each task references specific requirements for traceability; see `requirements.md` for the full acceptance criteria text.
- The design document (`design.md`) contains the complete component interface specifications and CSS variable definitions — treat those as the authoritative source during implementation.
- The `ThemeModule.init()` call **must** be the first line of `Bootstrap.init()` to avoid a flash of the wrong theme before the DOM paints.
- Property tests require fast-check. Load it via `<script src="https://cdn.jsdelivr.net/npm/fast-check/lib/bundle/fast-check.min.js"></script>` in `tests/run-tests.html`. No test runner is required — assertions display directly in the page.
- All 19 correctness properties from design.md have corresponding property-test sub-tasks (marked `*`); each sub-task explicitly identifies the property number and the requirement clause it validates.
- Checkpoints at tasks 9 and 13 are integration gates — reach them before moving to styling or tests respectively.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.1"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2", "5.3", "5.4", "5.5", "6.1"] },
    { "id": 6, "tasks": ["5.6", "5.7", "5.8", "6.2", "6.3", "6.4"] },
    { "id": 7, "tasks": ["6.5", "7.1", "8.1"] },
    { "id": 8, "tasks": ["7.2", "7.3", "8.2", "8.3"] },
    { "id": 9, "tasks": ["7.4", "7.5", "7.6", "8.4", "8.5"] },
    { "id": 10, "tasks": ["7.7", "7.8", "7.9", "9.1"] },
    { "id": 11, "tasks": ["9.2", "10.1", "10.2"] },
    { "id": 12, "tasks": ["11.1", "12.1", "12.2"] },
    { "id": 13, "tasks": ["13.1", "13.2"] }
  ]
}
```
