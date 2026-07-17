# Requirements Document

## Introduction

The To-Do List Life Dashboard is a client-side web application built with HTML, CSS, and vanilla JavaScript. It provides a personal productivity dashboard combining a greeting panel, a focus timer, a task manager, and a quick-links launcher — all persisted via the browser's Local Storage API. The application requires no server, no build step, and no external dependencies. It must run in modern browsers (Chrome, Firefox, Edge, Safari) and may also be packaged as a browser extension.

## Glossary

- **Dashboard**: The single-page web application described in this document.
- **User**: The person interacting with the Dashboard in a browser.
- **Task**: A to-do item that has a title, a completion state, and a creation timestamp.
- **Link**: A saved quick-link record containing a label and a URL.
- **Focus_Timer**: The built-in Pomodoro-style countdown timer component.
- **Greeting_Panel**: The UI section that displays the current time, date, and a personalized greeting.
- **Task_List**: The UI component that renders, manages, and persists Tasks.
- **Quick_Links_Panel**: The UI component that renders, manages, and persists Links.
- **Storage**: The browser's `localStorage` API used for all client-side persistence.
- **Theme**: The visual mode of the Dashboard — either "light" or "dark".
- **Sort_Order**: The ordering applied to the Task_List — either "default" (creation order), "alphabetical", or "completed-last".

---

## Requirements

### Requirement 1: Project Structure and Code Organisation

**User Story:** As a developer, I want a clean, single-file-per-type project layout, so that the codebase is easy to navigate and maintain.

#### Acceptance Criteria

1. THE Dashboard SHALL be structured with exactly one HTML file at the project root, exactly one CSS file inside a `css/` directory, and exactly one JavaScript file inside a `js/` directory.
2. THE Dashboard SHALL use semantic HTML5 elements (`<header>`, `<main>`, `<section>`, `<nav>`, `<article>`, `<footer>`, etc.) throughout all markup; no layout-bearing content SHALL be placed inside non-semantic elements where a semantic alternative exists.
3. THE Dashboard SHALL load without any build step, bundler, or server — opening the HTML file directly in a browser SHALL produce a fully functional application with all styles applied and all scripts executing without console errors.
4. THE Dashboard SHALL not depend on any external JavaScript framework or UI library (e.g., React, Vue, Angular, jQuery), including libraries loaded via CDN `<script src>` tags or dynamic imports.
5. IF a CSS or JS file referenced by the HTML is absent, THEN THE Dashboard SHALL remain parseable and SHALL NOT throw uncaught errors that block the rest of the page from loading.

---

### Requirement 2: Browser Compatibility and Deployment

**User Story:** As a user, I want the Dashboard to work in any modern browser, so that I am not constrained to a specific environment.

#### Acceptance Criteria

1. THE Dashboard SHALL function correctly in the latest stable versions of Chrome, Firefox, Edge, and Safari without polyfills or browser-specific workarounds.
2. WHERE the Dashboard is packaged as a browser extension, THE Dashboard SHALL operate using only APIs available to browser extension content pages or extension new-tab overrides.
3. IF the Dashboard is opened in a browser that does not support `localStorage` or ES6+, THEN THE Dashboard SHALL display a visible, human-readable message informing the User that their browser is unsupported, and SHALL NOT attempt to execute application logic that would throw uncaught errors.

---

### Requirement 3: Data Persistence via Local Storage

**User Story:** As a user, I want my tasks, links, name, and preferences saved automatically, so that my data survives page refreshes and browser restarts.

#### Acceptance Criteria

1. WHEN the User creates, edits, completes, or deletes a Task, THE Storage SHALL be updated with the full current Task collection before the next user interaction event is processed.
2. WHEN the User adds or removes a Link, THE Storage SHALL be updated with the full current Link collection before the next user interaction event is processed.
3. WHEN the User sets a custom name (between 1 and 100 characters inclusive), THE Storage SHALL persist the name under a dedicated key.
4. WHEN the User toggles the Theme, THE Storage SHALL persist the selected Theme value, which SHALL be one of the defined options ("light" or "dark").
5. WHEN the User sets a Sort_Order, THE Storage SHALL persist the selected Sort_Order value.
6. WHEN the Dashboard is loaded, THE Dashboard SHALL read all persisted data from Storage and restore the last saved state within 500 ms before rendering any interactive UI.
7. IF Storage is unavailable or throws an error, THEN THE Dashboard SHALL display a non-blocking warning message visible for at least 3 seconds and continue operating with in-memory state only, ensuring that all in-memory state operations behave identically to Storage-backed operations.
8. IF persisted data in Storage is corrupt or cannot be parsed as valid JSON, THEN THE Dashboard SHALL discard that data, initialise the affected state to its default empty state, and display a non-blocking warning message to the User.

---

### Requirement 4: Greeting Panel

**User Story:** As a user, I want to see the current time, date, and a personalised greeting when I open the Dashboard, so that I feel welcomed and oriented.

#### Acceptance Criteria

1. THE Greeting_Panel SHALL display the current local time updated every second, formatted as `HH:MM:SS` in 24-hour notation.
2. THE Greeting_Panel SHALL display the current local date formatted as the full weekday name, day, full month name, and four-digit year (e.g., "Thursday, 17 July 2026").
3. WHEN the local hour is between 05:00 and 11:59 (inclusive), THE Greeting_Panel SHALL display the greeting prefix "Good morning".
4. WHEN the local hour is between 12:00 and 17:59 (inclusive), THE Greeting_Panel SHALL display the greeting prefix "Good afternoon".
5. WHEN the local hour is between 18:00 and 23:59 (inclusive), THE Greeting_Panel SHALL display the greeting prefix "Good evening".
6. WHEN the local hour is between 00:00 and 04:59 (inclusive), THE Greeting_Panel SHALL display the greeting prefix "Good evening".
7. WHERE a custom name is saved in Storage, THE Greeting_Panel SHALL append a comma, a space, and the saved name to the greeting prefix (e.g., "Good morning, Alex").
8. WHERE no custom name is saved, THE Greeting_Panel SHALL display only the greeting prefix without a name suffix.
9. THE Greeting_Panel SHALL provide an inline editable field that allows the User to type and save a custom name between 1 and 50 characters (inclusive).
10. WHEN the User submits a custom name (via Enter key or blur event), THE Dashboard SHALL persist the name to Storage immediately and reflect the updated greeting within 1 second.
11. IF the User attempts to submit an empty string or a name exceeding 50 characters, THEN THE Greeting_Panel SHALL reject the submission, display a visible error indication adjacent to the input field, and retain the previously saved name.

---

### Requirement 5: Focus Timer

**User Story:** As a user, I want a 25-minute countdown timer with start, stop, and reset controls, so that I can work in focused Pomodoro-style sessions.

#### Acceptance Criteria

1. THE Focus_Timer SHALL initialise with a countdown value of exactly 25 minutes (1500 seconds) displayed as `MM:SS`.
2. WHEN the User activates the start control, THE Focus_Timer SHALL begin counting down one second per real-world second.
3. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL update the displayed time every second.
4. WHEN the User activates the stop control, THE Focus_Timer SHALL pause the countdown and retain the current remaining time.
5. WHEN the User activates the reset control, THE Focus_Timer SHALL stop any active countdown and restore the display to 25:00.
6. WHEN the countdown reaches 00:00, THE Focus_Timer SHALL stop automatically and notify the User with a browser `alert` or an in-page notification.
7. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL disable the start control and enable the stop and reset controls.
8. WHILE the Focus_Timer is paused or at the initial state, THE Focus_Timer SHALL enable the start control and disable the stop control.
9. IF the User activates the start control while the Focus_Timer is already counting down, THEN THE Focus_Timer SHALL ignore the activation and continue counting without resetting or duplicating the interval.
10. WHEN the User activates the start control while the Focus_Timer is paused with remaining time greater than 00:00, THE Focus_Timer SHALL resume counting down from the retained remaining time.

---

### Requirement 6: Task Management

**User Story:** As a user, I want to add, edit, complete, sort, and delete tasks, so that I can track and manage my personal to-do list.

#### Acceptance Criteria

1. THE Task_List SHALL provide an input field and a submit control that allow the User to add a new Task with a non-empty title of at most 200 characters.
2. IF the User attempts to submit an empty title, THEN THE Task_List SHALL display an inline validation message and SHALL NOT create a Task.
3. WHEN a Task is created, THE Task_List SHALL assign a unique identifier and the current timestamp to the Task and append it to the list.
4. WHEN the User activates the edit control for a Task, THE Task_List SHALL replace the Task title with an editable input pre-populated with the current title.
5. WHEN the User presses the Enter key while editing a Task title, THE Task_List SHALL confirm the edit, update the Task title in Storage, and re-render the Task; WHEN the User presses the Escape key while editing, THE Task_List SHALL cancel the edit and restore the original title without modifying Storage.
6. IF the User confirms an edit with an empty title, THEN THE Task_List SHALL discard the change and restore the original title.
7. WHEN the User activates the completion toggle for a Task, THE Task_List SHALL update the Task's completion state and apply a strikethrough text decoration to the title of completed Tasks, removing the strikethrough from incomplete Tasks.
8. WHEN the User activates the delete control for a Task, THE Task_List SHALL remove the Task from both the rendered list and Storage.
9. WHEN the Sort_Order is "default", THE Task_List SHALL render Tasks in creation-timestamp order (oldest first).
10. WHEN the Sort_Order is "alphabetical", THE Task_List SHALL render Tasks sorted by title in case-insensitive ascending alphabetical order.
11. WHEN the Sort_Order is "completed-last", THE Task_List SHALL render Tasks with incomplete Tasks first and completed Tasks last, preserving creation order within each group.
12. THE Task_List SHALL provide a sort selector control that allows the User to switch between all three Sort_Order values; the selected value SHALL be persisted to Storage.
13. WHEN the Dashboard is loaded and no Sort_Order is persisted in Storage, THE Task_List SHALL default to the "default" Sort_Order.

---

### Requirement 7: Quick Links Panel

**User Story:** As a user, I want to save and open favourite website links from the Dashboard, so that I can reach frequently used sites in one click.

#### Acceptance Criteria

1. THE Quick_Links_Panel SHALL provide a form with a label field (maximum 100 characters) and a URL field (maximum 2048 characters) that allows the User to add a new Link.
2. IF the User submits the add-link form with an empty label or an empty URL, THEN THE Quick_Links_Panel SHALL display an inline validation message adjacent to the empty field and SHALL NOT create a Link.
3. IF the User submits the add-link form with a URL that does not begin with `http://` or `https://`, THEN THE Quick_Links_Panel SHALL display an inline validation message adjacent to the URL field and SHALL NOT create a Link.
4. WHEN a Link is created, THE Quick_Links_Panel SHALL render a clickable button labelled with the Link's label within 500 ms of submission.
5. WHEN the User activates a Link button, THE Dashboard SHALL open the associated URL in a new browser tab without navigating away from the Dashboard.
6. WHEN the User activates the delete control for a Link, THE Quick_Links_Panel SHALL remove the Link from both the rendered panel and Storage within 500 ms.
7. IF the total number of saved Links reaches 50, THEN THE Quick_Links_Panel SHALL display an inline message informing the User that the maximum link limit has been reached and SHALL disable the add-link form until at least one Link is deleted.

---

### Requirement 8: Light / Dark Theme Toggle

**User Story:** As a user, I want to switch between light and dark visual modes, so that I can use the Dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control that switches the Theme between "light" and "dark".
2. WHEN the Theme is set to "dark", THE Dashboard SHALL apply a dark-mode colour palette to all visible UI elements, including backgrounds, text, borders, and interactive components.
3. WHEN the Theme is set to "light", THE Dashboard SHALL apply a light-mode colour palette to all visible UI elements, including backgrounds, text, borders, and interactive components.
4. WHEN the Dashboard is loaded, THE Dashboard SHALL apply the Theme value persisted in Storage before the first paint so that no flash of the opposite theme is visible to the User.
5. WHEN the Dashboard is loaded and no Theme value is persisted in Storage, THE Dashboard SHALL default to "light" theme.
6. WHEN the User activates the theme toggle, THE Dashboard SHALL persist the new Theme value to Storage immediately.
7. THE toggle control SHALL display a visible indicator of the currently active Theme (e.g., a sun icon for light mode and a moon icon for dark mode), updating within 300 ms of the toggle activation.

---

### Requirement 9: Visual Design and Accessibility

**User Story:** As a user, I want a clean, readable, and accessible interface, so that the Dashboard is comfortable and usable for everyone.

#### Acceptance Criteria

1. THE Dashboard SHALL apply a consistent typographic scale using a readable sans-serif font with a base size of at least 16 CSS pixels and a line height of at least 1.5× the font size for body text.
2. THE Dashboard SHALL maintain a clear visual hierarchy using at least three heading levels, with a minimum of 4 CSS px size difference between adjacent heading levels and a minimum of 16 CSS px spacing between major sections.
3. THE Dashboard SHALL be fully responsive, rendering on viewport widths from 320 px to at least 1920 px without horizontal scrolling or content overflow that obscures or truncates interactive controls.
4. THE Dashboard SHALL ensure all interactive controls have a visible focus indicator with a minimum 2 CSS px outline width and a contrast ratio of at least 3:1 between the indicator and the adjacent background colour.
5. THE Dashboard SHALL provide descriptive `aria-label` attributes or visible labels for all icon-only controls.
6. THE Dashboard SHALL not use CSS animations or transitions with a duration exceeding 300 ms for routine UI interactions.
7. WHEN the User's system has the `prefers-reduced-motion` media feature set to "reduce", THE Dashboard SHALL disable all CSS animations and transitions, applying instantaneous (0 ms) state changes instead.
8. THE Dashboard SHALL ensure text contrast ratios meet WCAG 2.1 Level AA requirements: at least 4.5:1 for normal text and at least 3:1 for large text (18 px bold or 24 px regular and above).

---

### Requirement 10: Performance

**User Story:** As a user, I want the Dashboard to load and respond instantly, so that it never interrupts my workflow.

#### Acceptance Criteria

1. THE Dashboard SHALL complete its initial render (DOM interactive) within 1 second on a device with at least 4 CPU cores, 8 GB RAM, and a modern evergreen browser with no network throttling applied.
2. WHEN the User performs any interactive action (adding, editing, deleting, toggling, timing), THE Dashboard SHALL reflect the change in the UI within 100 ms of the user input event.
3. IF a Storage read or write operation takes longer than 50 ms, THEN THE Dashboard SHALL execute it asynchronously or in a non-blocking manner so that the main thread remains unblocked and the UI remains responsive during the operation.
4. IF the Dashboard's initial render takes longer than 1 second, THEN THE Dashboard SHALL display a loading indicator within 200 ms of page load to provide visible feedback to the User.
