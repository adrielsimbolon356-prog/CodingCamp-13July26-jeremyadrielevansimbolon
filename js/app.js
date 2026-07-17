(function () {
  'use strict';

  // === StorageService ===

  var StorageService = {
    lastError: null,
    _available: true,

    isAvailable: function () {
      try {
        localStorage.setItem('tld:probe', '1');
        localStorage.removeItem('tld:probe');
        return true;
      } catch (e) {
        return false;
      }
    },

    read: function (key) {
      try {
        var raw = localStorage.getItem(key);
        return JSON.parse(raw);
      } catch (e) {
        StorageService.lastError = e.message;
        return null;
      }
    },

    write: function (key, value) {
      if (StorageService._available === false) {
        return; // no-op when storage is unavailable
      }
      try {
        var serialized = JSON.stringify(value);
        localStorage.setItem(key, serialized);
      } catch (e) {
        if (e instanceof DOMException || e.name === 'QuotaExceededError') {
          document.dispatchEvent(new CustomEvent('storage-error', { detail: e.message }));
        }
      }
    },

    remove: function (key) {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        // swallow errors silently
      }
    }
  };

  // === StateManager ===

  var State = {
    tasks: [],
    links: [],
    name: null,
    theme: 'light',
    sortOrder: 'default',
    timer: {
      remaining: 1500,
      running: false,
      intervalId: null
    }
  };

  var StateManager = {
    get: function () {
      return State;
    },

    set: function (partialState) {
      Object.assign(State, partialState);

      var keyMap = {
        tasks: 'tld:tasks',
        links: 'tld:links',
        name: 'tld:name',
        theme: 'tld:theme',
        sortOrder: 'tld:sortOrder'
      };

      Object.keys(partialState).forEach(function (key) {
        if (keyMap[key]) {
          StorageService.write(keyMap[key], State[key]);
        }
      });
    },

    getTask: function (id) {
      return State.tasks.find(function (t) { return t.id === id; });
    },

    setTask: function (id, partial) {
      var task = State.tasks.find(function (t) { return t.id === id; });
      if (task) {
        Object.assign(task, partial);
        StorageService.write('tld:tasks', State.tasks);
      }
    },

    removeTask: function (id) {
      State.tasks = State.tasks.filter(function (t) { return t.id !== id; });
      StorageService.write('tld:tasks', State.tasks);
    },

    getLinks: function () {
      return State.links;
    },

    setLink: function (link) {
      State.links.push(link);
      StorageService.write('tld:links', State.links);
    },

    removeLink: function (id) {
      State.links = State.links.filter(function (l) { return l.id !== id; });
      StorageService.write('tld:links', State.links);
    }
  };

  // === ThemeModule ===

  var ThemeModule = {
    apply: function (theme) {
      document.documentElement.setAttribute('data-theme', theme);

      var btn = document.getElementById('theme-toggle');
      if (!btn) return;

      if (theme === 'light') {
        btn.setAttribute('aria-label', 'Switch to dark theme');
        btn.textContent = '☀️';
      } else {
        btn.setAttribute('aria-label', 'Switch to light theme');
        btn.textContent = '🌙';
      }
    },

    init: function () {
      var stored = StorageService.read('tld:theme');
      var resolved = (stored === 'light' || stored === 'dark') ? stored : 'light';
      ThemeModule.apply(resolved);

      var btn = document.getElementById('theme-toggle');
      if (btn) {
        btn.addEventListener('click', function () {
          ThemeModule.toggle();
        });
      }
    },

    toggle: function () {
      var current = document.documentElement.dataset.theme;
      var opposite = (current === 'dark') ? 'light' : 'dark';
      StateManager.set({ theme: opposite });
      ThemeModule.apply(opposite);
    }
  };

  // === GreetingModule ===

  function formatTime(date) {
    var hours   = String(date.getHours()).padStart(2, '0');
    var minutes = String(date.getMinutes()).padStart(2, '0');
    var seconds = String(date.getSeconds()).padStart(2, '0');
    return hours + ':' + minutes + ':' + seconds;
  }

  function formatDate(date) {
    return date.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function getGreetingPrefix(hour) {
    if (hour >= 5 && hour <= 11) {
      return 'Good morning';
    }
    if (hour >= 12 && hour <= 17) {
      return 'Good afternoon';
    }
    return 'Good evening';
  }

  var GreetingModule = {
    render: function () {
      var now = new Date();

      var clockEl = document.getElementById('clock');
      if (clockEl) {
        clockEl.textContent = formatTime(now);
      }

      var dateEl = document.getElementById('date');
      if (dateEl) {
        dateEl.textContent = formatDate(now);
      }

      var greetingEl = document.getElementById('greeting');
      if (greetingEl) {
        var prefix = getGreetingPrefix(now.getHours());
        var name = StateManager.get().name;
        var text = name ? prefix + ', ' + name : prefix;
        greetingEl.textContent = text;
      }
    },

    saveName: function (raw) {
      var trimmed = raw ? raw.trim() : '';
      var errorEl = document.getElementById('name-error');

      if (trimmed.length === 0 || trimmed.length > 50) {
        if (errorEl) {
          errorEl.textContent = trimmed.length === 0
            ? 'Name cannot be empty.'
            : 'Name must be 50 characters or fewer.';
        }
        return false;
      }

      StateManager.set({ name: trimmed });

      if (errorEl) {
        errorEl.textContent = '';
      }

      GreetingModule.render();
      return true;
    },

    init: function () {
      // Pre-populate name input from persisted state
      var nameInput = document.getElementById('name-input');
      if (nameInput) {
        var savedName = StateManager.get().name;
        if (savedName) {
          nameInput.value = savedName;
        }

        nameInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            GreetingModule.saveName(nameInput.value);
          }
        });

        nameInput.addEventListener('blur', function () {
          if (nameInput.value.trim().length > 0) {
            GreetingModule.saveName(nameInput.value);
          }
        });
      }

      // Initial render
      GreetingModule.render();

      // Tick every second
      setInterval(function () {
        GreetingModule.render();
      }, 1000);
    }
  };

  // === TimerModule ===

  var TimerModule = {
    formatTime: function (s) {
      var minutes = Math.floor(s / 60);
      var seconds = s % 60;
      var mm = String(minutes).padStart(2, '0');
      var ss = String(seconds).padStart(2, '0');
      return mm + ':' + ss;
    },

    render: function () {
      var state = StateManager.get();
      var display = document.querySelector('#timer-display');
      if (display) {
        display.textContent = TimerModule.formatTime(state.timer.remaining);
      }
      var btnStart = document.querySelector('#btn-start');
      if (btnStart) {
        btnStart.disabled = state.timer.running;
      }
      var btnStop = document.querySelector('#btn-stop');
      if (btnStop) {
        btnStop.disabled = !state.timer.running;
      }
      var btnReset = document.querySelector('#btn-reset');
      if (btnReset) {
        btnReset.disabled = false;
      }
    },

    tick: function () {
      if (State.timer.remaining <= 0) {
        clearInterval(State.timer.intervalId);
        return;
      }
      State.timer.remaining -= 1;
      TimerModule.render();
      if (State.timer.remaining === 0) {
        TimerModule.onComplete();
      }
    },

    onComplete: function () {
      clearInterval(State.timer.intervalId);
      State.timer.running = false;
      TimerModule.render();
      showToast('Focus session complete! Time for a break.');
    },

    start: function () {
      if (State.timer.running) return;
      State.timer.intervalId = setInterval(function () { TimerModule.tick(); }, 1000);
      State.timer.running = true;
      TimerModule.render();
    },

    stop: function () {
      clearInterval(State.timer.intervalId);
      State.timer.running = false;
      State.timer.intervalId = null;
      TimerModule.render();
    },

    reset: function () {
      TimerModule.stop();
      State.timer.remaining = 1500;
      TimerModule.render();
    },

    init: function () {
      TimerModule.render();
      var btnStart = document.querySelector('#btn-start');
      if (btnStart) {
        btnStart.addEventListener('click', function () { TimerModule.start(); });
      }
      var btnStop = document.querySelector('#btn-stop');
      if (btnStop) {
        btnStop.addEventListener('click', function () { TimerModule.stop(); });
      }
      var btnReset = document.querySelector('#btn-reset');
      if (btnReset) {
        btnReset.addEventListener('click', function () { TimerModule.reset(); });
      }
    }
  };

  // === TaskModule ===

  var TaskModule = {
    sortTasks: function (tasks, order) {
      var copy = tasks.slice();

      if (order === 'alphabetical') {
        copy.sort(function (a, b) {
          var aLower = a.title.toLowerCase();
          var bLower = b.title.toLowerCase();
          if (aLower < bLower) return -1;
          if (aLower > bLower) return 1;
          return 0;
        });
      } else if (order === 'completed-last') {
        copy.sort(function (a, b) {
          // incomplete (false) before complete (true)
          if (a.completed === b.completed) {
            // preserve createdAt order within each group
            return a.createdAt - b.createdAt;
          }
          return a.completed ? 1 : -1;
        });
      } else {
        // 'default': ascending by createdAt
        copy.sort(function (a, b) {
          return a.createdAt - b.createdAt;
        });
      }

      return copy;
    },

    addTask: function (title) {
      var trimmed = title.trim();
      var errorEl = document.getElementById('task-error');

      if (trimmed.length === 0) {
        if (errorEl) errorEl.textContent = 'Task title cannot be empty.';
        return;
      }

      if (trimmed.length > 200) {
        if (errorEl) errorEl.textContent = 'Task title must be 200 characters or fewer.';
        return;
      }

      var id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString());
      var newTask = {
        id: id,
        title: trimmed,
        completed: false,
        createdAt: Date.now()
      };

      StateManager.set({ tasks: State.tasks.concat([newTask]) });

      var inputEl = document.getElementById('add-task-input');
      if (inputEl) inputEl.value = '';
      if (errorEl) errorEl.textContent = '';

      TaskModule.render();
    },

    deleteTask: function (id) {
      StateManager.removeTask(id);
      TaskModule.render();
    },

    renderTaskItem: function (task) {
      var li = document.createElement('li');

      // Checkbox
      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('data-id', task.id);
      checkbox.checked = task.completed;

      // Title span
      var titleSpan = document.createElement('span');
      titleSpan.className = 'task-title';
      titleSpan.textContent = task.title;
      if (task.completed) {
        titleSpan.style.textDecoration = 'line-through';
      }

      // Edit button
      var editBtn = document.createElement('button');
      editBtn.setAttribute('aria-label', 'Edit task: ' + task.title);
      editBtn.textContent = 'Edit';

      // Delete button
      var deleteBtn = document.createElement('button');
      deleteBtn.setAttribute('aria-label', 'Delete task: ' + task.title);
      deleteBtn.textContent = 'Delete';

      li.appendChild(checkbox);
      li.appendChild(titleSpan);
      li.appendChild(editBtn);
      li.appendChild(deleteBtn);

      return li;
    },

    toggleTask: function (id) {
      var task = StateManager.getTask(id);
      if (!task) return;
      StateManager.setTask(id, { completed: !task.completed });
      TaskModule.render();
    },

    editTask: function (id, newTitle) {
      var trimmed = newTitle ? newTitle.trim() : '';
      if (trimmed.length === 0) {
        // Empty title — restore by re-rendering without saving
        TaskModule.render();
        return;
      }
      StateManager.setTask(id, { title: trimmed });
      TaskModule.render();
    },

    render: function () {
      var sorted = TaskModule.sortTasks(State.tasks, State.sortOrder);
      var list = document.getElementById('task-items');
      if (!list) return;

      // Clear existing items
      list.innerHTML = '';

      sorted.forEach(function (task) {
        var li = TaskModule.renderTaskItem(task);

        // Wire checkbox → toggleTask
        var checkbox = li.querySelector('input[type="checkbox"]');
        if (checkbox) {
          checkbox.addEventListener('change', function () {
            TaskModule.toggleTask(task.id);
          });
        }

        // Wire edit button → edit mode
        var editBtn = li.querySelectorAll('button')[0];
        if (editBtn) {
          editBtn.addEventListener('click', function () {
            var span = li.querySelector('.task-title');
            if (!span) return;

            var originalTitle = task.title;

            // Replace span with an input
            var input = document.createElement('input');
            input.type = 'text';
            input.value = originalTitle;
            input.className = 'task-edit-input';
            input.setAttribute('aria-label', 'Edit task title');
            li.replaceChild(input, span);
            input.focus();
            input.select();

            function confirmEdit() {
              TaskModule.editTask(task.id, input.value);
            }

            function cancelEdit() {
              // Restore original span without saving
              var restoredSpan = document.createElement('span');
              restoredSpan.className = 'task-title';
              restoredSpan.textContent = originalTitle;
              if (task.completed) {
                restoredSpan.style.textDecoration = 'line-through';
              }
              li.replaceChild(restoredSpan, input);
            }

            input.addEventListener('keydown', function (e) {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirmEdit();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                cancelEdit();
              }
            });

            // Confirm on blur (clicking away)
            input.addEventListener('blur', function () {
              // Only act if the input is still in the DOM (not already replaced)
              if (input.parentNode === li) {
                confirmEdit();
              }
            });
          });
        }

        // Wire delete button → deleteTask
        var deleteBtn = li.querySelectorAll('button')[1];
        if (deleteBtn) {
          deleteBtn.addEventListener('click', function () {
            TaskModule.deleteTask(task.id);
          });
        }

        list.appendChild(li);
      });
    },

    init: function () {
      var state = StateManager.get();

      // Set sort selector to persisted value
      var sortSelect = document.getElementById('sort-order');
      if (sortSelect) {
        sortSelect.value = state.sortOrder || 'default';

        sortSelect.addEventListener('change', function () {
          StateManager.set({ sortOrder: sortSelect.value });
          TaskModule.render();
        });
      }

      // Wire add-task form
      var form = document.getElementById('add-task-form');
      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var input = document.getElementById('add-task-input');
          TaskModule.addTask(input ? input.value : '');
        });
      }

      // Initial render
      TaskModule.render();
    }
  };

  // === LinksModule ===

  var LinksModule = {
    validateUrl: function (url) {
      return url.startsWith('http://') || url.startsWith('https://');
    },

    renderLinkButton: function (link) {
      var container = document.createElement('div');

      var linkBtn = document.createElement('button');
      linkBtn.textContent = link.label;
      linkBtn.setAttribute('data-id', link.id);

      var deleteBtn = document.createElement('button');
      deleteBtn.setAttribute('aria-label', 'Delete link: ' + link.label);
      deleteBtn.setAttribute('data-id', link.id);

      container.appendChild(linkBtn);
      container.appendChild(deleteBtn);

      return container;
    },

    addLink: function (label, url) {
      var trimmedLabel = label ? label.trim() : '';
      var trimmedUrl   = url   ? url.trim()   : '';

      var labelErrorEl = document.getElementById('link-label-error');
      var urlErrorEl   = document.getElementById('link-url-error');
      var limitMsgEl   = document.getElementById('links-limit-msg');

      // Clear previous errors
      if (labelErrorEl) labelErrorEl.textContent = '';
      if (urlErrorEl)   urlErrorEl.textContent   = '';

      if (trimmedLabel.length === 0) {
        if (labelErrorEl) labelErrorEl.textContent = 'Label cannot be empty.';
        return;
      }

      if (trimmedUrl.length === 0) {
        if (urlErrorEl) urlErrorEl.textContent = 'URL cannot be empty.';
        return;
      }

      if (!LinksModule.validateUrl(trimmedUrl)) {
        if (urlErrorEl) urlErrorEl.textContent = 'URL must start with http:// or https://';
        return;
      }

      if (State.links.length >= 50) {
        if (limitMsgEl) limitMsgEl.removeAttribute('hidden');
        return;
      }

      var id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString());
      StateManager.setLink({ id: id, label: trimmedLabel, url: trimmedUrl });

      // Clear form inputs and errors
      var labelInput = document.getElementById('link-label-input');
      var urlInput   = document.getElementById('link-url-input');
      if (labelInput) labelInput.value = '';
      if (urlInput)   urlInput.value   = '';
      if (labelErrorEl) labelErrorEl.textContent = '';
      if (urlErrorEl)   urlErrorEl.textContent   = '';

      LinksModule.render();
    },

    deleteLink: function (id) {
      StateManager.removeLink(id);
      LinksModule.render();
    },

    render: function () {
      var grid = document.getElementById('links-grid');
      if (!grid) return;

      grid.innerHTML = '';

      State.links.forEach(function (link) {
        var container = LinksModule.renderLinkButton(link);

        // First button = link button (open URL)
        var linkBtn   = container.querySelectorAll('button')[0];
        // Second button = delete button
        var deleteBtn = container.querySelectorAll('button')[1];

        if (linkBtn) {
          linkBtn.addEventListener('click', function () {
            window.open(link.url, '_blank');
          });
        }

        if (deleteBtn) {
          deleteBtn.addEventListener('click', function () {
            LinksModule.deleteLink(link.id);
          });
        }

        grid.appendChild(container);
      });

      var limitMsgEl = document.getElementById('links-limit-msg');
      var form       = document.getElementById('add-link-form');

      if (State.links.length >= 50) {
        if (limitMsgEl) limitMsgEl.removeAttribute('hidden');
        if (form) {
          var fields = form.querySelectorAll('input, button');
          fields.forEach(function (el) { el.disabled = true; });
        }
      } else {
        if (limitMsgEl) limitMsgEl.setAttribute('hidden', '');
        if (form) {
          var fields = form.querySelectorAll('input, button');
          fields.forEach(function (el) { el.disabled = false; });
        }
      }
    },

    init: function () {
      LinksModule.render();

      var form = document.getElementById('add-link-form');
      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var labelInput = document.getElementById('link-label-input');
          var urlInput   = document.getElementById('link-url-input');
          LinksModule.addLink(
            labelInput ? labelInput.value : '',
            urlInput   ? urlInput.value   : ''
          );
        });
      }
    }
  };

  // === Notification Helpers ===

  function showToast(message, duration) {
    var ms = (typeof duration === 'number') ? duration : 4000;
    var container = document.getElementById('toast-container');
    if (!container) return;

    var toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(function () {
      if (toast.parentNode === container) {
        container.removeChild(toast);
      }
    }, ms);
  }

  function showBanner(message) {
    var banner = document.createElement('div');
    banner.className = 'banner-warning';
    banner.setAttribute('role', 'alert');
    banner.textContent = message;
    document.body.prepend(banner);
  }

  // === Bootstrap ===

  var Bootstrap = {
    init: function () {
      // Show loading indicator immediately — before any other work
      var loadingEl = document.getElementById('loading-indicator');
      if (loadingEl) {
        loadingEl.removeAttribute('hidden');
        loadingEl.removeAttribute('aria-hidden');
      }

      // Unsupported-browser guard — must run before anything touches the DOM
      if (typeof localStorage === 'undefined' || typeof Promise === 'undefined') {
        document.body.innerHTML = '<p class="compat-warning">Your browser is not supported. Please upgrade to a modern browser.</p>';
        return;
      }

      // Theme must apply first to prevent flash of wrong theme
      ThemeModule.init();

      // Check localStorage availability; make write a no-op if unavailable
      if (!StorageService.isAvailable()) {
        StorageService._available = false;
        showBanner('Local storage is unavailable. Changes will not be saved after refresh.');
      } else {
        StorageService._available = true;
      }

      // Read and validate all five storage keys; collect whether any read failed
      StorageService.lastError = null;
      var anyReadError = false;

      var rawTasks     = StorageService.read('tld:tasks');
      if (StorageService.lastError) { anyReadError = true; StorageService.lastError = null; }

      var rawLinks     = StorageService.read('tld:links');
      if (StorageService.lastError) { anyReadError = true; StorageService.lastError = null; }

      var rawName      = StorageService.read('tld:name');
      if (StorageService.lastError) { anyReadError = true; StorageService.lastError = null; }

      var rawTheme     = StorageService.read('tld:theme');
      if (StorageService.lastError) { anyReadError = true; StorageService.lastError = null; }

      var rawSortOrder = StorageService.read('tld:sortOrder');
      if (StorageService.lastError) { anyReadError = true; StorageService.lastError = null; }

      // Validate types and fall back to safe defaults
      var resolvedTasks     = Array.isArray(rawTasks)     ? rawTasks     : [];
      var resolvedLinks     = Array.isArray(rawLinks)     ? rawLinks     : [];
      var resolvedName      = (typeof rawName === 'string')      ? rawName      : null;
      var resolvedTheme     = (rawTheme === 'light' || rawTheme === 'dark') ? rawTheme : 'light';
      var resolvedSortOrder = (rawSortOrder === 'default' || rawSortOrder === 'alphabetical' || rawSortOrder === 'completed-last')
                                ? rawSortOrder : 'default';

      if (anyReadError) {
        showToast('Some saved data could not be read and was reset.');
      }

      // Populate state with all resolved values
      StateManager.set({
        tasks:     resolvedTasks,
        links:     resolvedLinks,
        name:      resolvedName,
        theme:     resolvedTheme,
        sortOrder: resolvedSortOrder
      });

      // Initialise modules (GreetingModule.init starts the clock interval)
      GreetingModule.init();
      TimerModule.init();
      TaskModule.init();
      LinksModule.init();

      // Listen for quota-exceeded errors from StorageService.write
      document.addEventListener('storage-error', function () {
        showToast('Storage full — changes may not be saved.');
      });

      // Hide loading indicator — all modules are now initialised
      if (loadingEl) {
        loadingEl.setAttribute('hidden', '');
        loadingEl.setAttribute('aria-hidden', 'true');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', Bootstrap.init);

  // === Test Exports (only in test mode) ===
  if (typeof window !== 'undefined' && window.__TEST_MODE__ === true) {
    window.__testExports = {
      StorageService: StorageService,
      StateManager: StateManager,
      State: State,
      getGreetingPrefix: getGreetingPrefix,
      formatTime: formatTime,
      formatDate: formatDate,
      GreetingModule: GreetingModule,
      TimerModule: TimerModule,
      TaskModule: TaskModule,
      LinksModule: LinksModule,
      Bootstrap: Bootstrap
    };
  }

})();
