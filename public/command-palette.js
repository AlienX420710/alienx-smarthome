// Find a page, run something on this one, or say what you need. Each site passes
// its own commands and words as JSON; copies without that JSON do nothing.
let config;
let commands = [];
let shownCommands = [];
let active = 0;
let previousFocus = null;
let overlayFocus = null;
let konamiProgress = 0;
let work = new AbortController();
let toastTimer = 0;

const KONAMI =
  'arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a'.split(
    ' ',
  );
const root = () => document.querySelector('[data-command-palette]');
const input = () => document.getElementById(config?.inputId);
const results = () => document.getElementById(config?.resultsId);
const story = () => document.getElementById(config?.overlayId);
const options = () => [
  ...(results()?.querySelectorAll('button[data-command-index]') ?? []),
];
const plain = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036f’']/g, '');

// Words that shape a question without saying what it is about.
const FILLER = new Set(
  'a an and any are at can could do does for get have how i in is it me much my of ok on or our please that the there to us we what whats when where which who will with would you your'.split(
    ' ',
  ),
);

// "How much does it cost?" is about "cost"; "windows" also finds "window".
// A query made only of filler, such as a first typed letter, is kept as it is.
const searchWords = (query) => {
  const typed = plain(query)
    .split(/[\s?!.,]+/)
    .filter(Boolean);
  const words = typed.filter((word) => !FILLER.has(word));
  return (words.length ? words : typed).map((word) =>
    /^[a-z]{3,}[^s]s$/.test(word) ? word.slice(0, -1) : word,
  );
};

// Every word that matters has to appear; names count for more than keywords.
export function searchCommands(list, query) {
  const words = searchWords(query);
  if (!words.length) return list;
  return list
    .map((command, index) => {
      const name = plain(command.name);
      const alias = plain(command.alias ?? '');
      const rest = plain(`${command.description} ${command.keywords ?? ''}`);
      let score = 0;
      for (const word of words) {
        if (alias && (alias === word || alias === `/${word}`)) score += 12;
        else if (name.startsWith(word) || alias.startsWith(word)) score += 9;
        else if (name.includes(` ${word}`)) score += 7;
        else if (` ${rest}`.includes(` ${word}`)) score += 4;
        else if (word.length > 2 && `${name} ${alias} ${rest}`.includes(word))
          score += 1;
        else return null;
      }
      return { command, index, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ command }) => command);
}

// "I need a website for my bakery" is a request, not a search.
export function readRequest(query, rules) {
  const text = query.trim();
  if (!rules || text.startsWith('/')) return null;
  const words = plain(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const asks =
    /^(i|we|can|could|id|im|my|our|help|build|make|create|need|want|looking|please)$/.test(
      words[0] ?? '',
    ) && words.length >= 3;
  if (!asks && words.length < 5) return null;
  const sentence = ` ${words.join(' ')} `;
  const match = rules.types.find(([, phrases]) =>
    phrases.some((phrase) => sentence.includes(` ${phrase} `)),
  );
  return { text: text.slice(0, 600), type: match?.[0] ?? rules.fallback };
}

// The page a request opens reads it once, then forgets it.
export function takeRequest(key) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    return typeof value?.text === 'string' && typeof value.type === 'string'
      ? value
      : null;
  } catch {
    return null;
  }
}

const say = (message) => {
  const line = root()?.querySelector('[data-palette-status]');
  if (line && !root().hidden) {
    line.textContent = message;
    return;
  }
  let toast = document.getElementById(config.toastId);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = config.toastId;
    toast.className = 'palette__toast';
    toast.setAttribute('role', 'status');
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3600);
};
const go = (href) => {
  window.location.href = href;
};
const motionOff = () =>
  config.motionAttribute &&
  document.documentElement.getAttribute(config.motionAttribute) === 'off';
const still = () =>
  motionOff() ||
  (matchMedia('(prefers-reduced-motion: reduce)').matches &&
    document.documentElement.getAttribute(config.motionAttribute) !== 'on');

const states = {
  motion: () => (still() ? 'Off' : 'On'),
  theme: () =>
    document.documentElement.getAttribute(config.themeAttribute) ? '' : 'On',
};

const actions = {
  navigate: ({ href }) => go(href),
  open: ({ href }) => window.open(href, '_blank', 'noopener,noreferrer'),
  motion: () => {
    const next = still() ? 'on' : 'off';
    window[config.motionSetter]?.(next);
    say(next === 'on' ? 'Motion is on.' : 'Motion is off.');
  },
  theme: () => {
    window[config.themeSetter]?.('system');
    say('Following your device.');
  },
  request: ({ request }) => {
    try {
      sessionStorage.setItem(config.request.key, JSON.stringify(request));
    } catch {
      // The form still opens; the words have to be typed again.
    }
    go(config.request.href);
  },
  effect: async ({ effect }, from) => {
    const { signal } = work;
    try {
      const { runEffect } = await import('./page-effects.js');
      if (signal.aborted) return;
      const ran = await runEffect(effect, {
        ...config.effects,
        from,
        signal,
        still: still(),
        setTheme: (theme) => window[config.themeSetter]?.(theme),
        done: (won) => {
          if (won && !signal.aborted && config.story) showStory();
        },
      });
      if (!ran && !signal.aborted) say(config.stillMessage);
    } catch {
      if (!signal.aborted) say('That one did not load. Please try again.');
    }
  },
};

const run = (command, from) => {
  if (!command.stay) close();
  void actions[command.action]?.(command, from);
  if (command.stay) render();
};

// ------------------------------------------------------------------- story

const showStory = () => {
  const { title, lines, links } = config.story;
  overlayFocus = document.activeElement;
  let dialog = story();
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = config.overlayId;
    dialog.className = 'palette__story';
    dialog.setAttribute('aria-labelledby', `${config.overlayId}-title`);
    document.body.append(dialog);
  }
  const heading = document.createElement('h2');
  heading.id = `${config.overlayId}-title`;
  heading.textContent = title;
  const list = document.createElement('ol');
  for (const line of lines) {
    const item = document.createElement('li');
    item.textContent = line;
    list.append(item);
  }
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Explore pages');
  for (const { label, href } of links) {
    if (!/^\/(?!\/)[a-z0-9/-]*$/i.test(href)) continue;
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    nav.append(link);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Close';
  button.dataset.commandOverlayClose = '';
  nav.append(button);
  dialog.replaceChildren(heading, list, nav);
  dialog.addEventListener(
    'close',
    () => {
      if (overlayFocus?.isConnected) overlayFocus.focus();
      overlayFocus = null;
    },
    { once: true },
  );
  if (!dialog.open) dialog.showModal();
};

// ------------------------------------------------------------------ drawing

const SVG = 'http://www.w3.org/2000/svg';
const row = (command, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = `${config.resultsId}-${index}`;
  button.dataset.commandIndex = String(index);
  button.className = `palette__item${index === active ? ' is-active' : ''}`;
  if (command.look) button.dataset.look = command.look;
  button.setAttribute('role', 'option');
  button.setAttribute('aria-selected', String(index === active));
  if (/^[a-z0-9-]+$/.test(command.icon ?? '')) {
    const icon = document.createElementNS(SVG, 'svg');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('viewBox', '0 0 24 24');
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', `#${command.icon}`);
    icon.append(use);
    button.append(icon);
  }
  const copy = document.createElement('span');
  const name = document.createElement('strong');
  const description = document.createElement('small');
  name.textContent = command.name;
  description.textContent = command.description;
  copy.append(name, description);
  button.append(copy);
  const state = states[command.action]?.();
  const hint = document.createElement('kbd');
  hint.textContent = state || command.alias || '↵';
  button.append(hint);
  return button;
};

const render = () => {
  const list = results();
  const field = input();
  if (!root() || !list) return;
  const query = field?.value.trim() ?? '';
  const request = readRequest(query, config.request);
  const found = searchCommands(commands, query);
  shownCommands = request
    ? [
        {
          name: config.request.name,
          description: `“${request.text}”`,
          icon: config.request.icon,
          look: 'request',
          action: 'request',
          request,
        },
        ...found,
      ]
    : found;
  active = Math.min(active, Math.max(0, shownCommands.length - 1));
  const nodes = shownCommands.map(row);
  const empty = !nodes.length;
  if (empty) {
    const nothing = document.createElement('div');
    nothing.className = 'palette__empty';
    nothing.setAttribute('role', 'option');
    nothing.setAttribute('aria-selected', 'false');
    nothing.textContent = config.empty ?? 'No matching command.';
    nodes.push(nothing);
  }
  if (!query && commands.some(({ group }) => group)) {
    const groups = new Map();
    nodes.forEach((node, index) => {
      const title = shownCommands[index].group ?? '';
      if (!groups.has(title)) {
        const group = document.createElement('div');
        const label = document.createElement('div');
        group.className = 'palette__group';
        group.dataset.group = title;
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', title);
        label.className = 'palette__label';
        label.setAttribute('aria-hidden', 'true');
        label.textContent = title;
        group.append(label);
        groups.set(title, group);
      }
      groups.get(title).append(node);
    });
    list.replaceChildren(...groups.values());
  } else list.replaceChildren(...nodes);
  field?.setAttribute(
    'aria-activedescendant',
    empty ? '' : `${config.resultsId}-${active}`,
  );
};
const highlight = (next) => {
  active = next;
  render();
  options()[active]?.scrollIntoView({ block: 'nearest' });
};

// --------------------------------------------------------------- lifecycle

const close = () => {
  const dialog = root();
  if (!dialog || dialog.hidden) return;
  dialog.close();
  dialog.hidden = true;
  if (previousFocus instanceof HTMLElement) previousFocus.focus();
  previousFocus = null;
};
const open = () => {
  const dialog = root();
  if (!dialog || !config) return;
  if (config.effects)
    void import('./page-effects.js')
      .then(({ stopEffect }) => stopEffect())
      .catch(() => {});
  const line = dialog.querySelector('[data-palette-status]');
  if (line) line.textContent = '';
  if (dialog.hidden) previousFocus = document.activeElement;
  dialog.hidden = false;
  if (!dialog.open) dialog.showModal();
  active = 0;
  render();
  input()?.focus();
  input()?.select();
};
const refresh = () => {
  config = undefined;
  commands = [];
  try {
    const value = JSON.parse(root()?.dataset.commandPalette ?? 'null');
    if (!Array.isArray(value?.commands)) return;
    config = value;
    commands = value.commands;
  } catch {
    return;
  }
  if (work.signal.aborted) work = new AbortController();
  active = 0;
  render();
};
const leave = () => {
  work.abort();
  close();
  story()?.close();
};

const key = (event) => {
  const dialog = root();
  if (!dialog || !config) return;
  const pressed = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && pressed === 'k') {
    event.preventDefault();
    if (dialog.hidden) open();
    else close();
    return;
  }
  if (dialog.hidden) {
    const typing =
      event.target instanceof Element &&
      event.target.closest('input, textarea, select, [contenteditable]');
    const game = commands.find(({ konami }) => konami);
    if (!game || typing || story()?.open || event.altKey) return;
    konamiProgress =
      pressed === KONAMI[konamiProgress]
        ? konamiProgress + 1
        : Number(pressed === KONAMI[0]);
    if (konamiProgress === KONAMI.length) {
      konamiProgress = 0;
      event.preventDefault();
      run(game);
    }
    return;
  }
  const list = options();
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  } else if (event.key === 'Tab') {
    const stops = [...dialog.querySelectorAll('button, input')];
    const edge = event.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0]).focus();
  } else if (event.target === input() && list.length) {
    // A result reached with Tab is a native button and activates itself.
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      highlight((active + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlight((active - 1 + list.length) % list.length);
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      run(shownCommands[active]);
    }
  }
};
const click = (event) => {
  if (!config || !(event.target instanceof Element)) return;
  if (event.target.closest('[data-command-overlay-close]')) story()?.close();
  if (event.target.closest('[data-palette-close]')) close();
  const item = event.target.closest('button[data-command-index]');
  if (!item || !results()?.contains(item)) return;
  const command = shownCommands[Number(item.dataset.commandIndex)];
  // Keyboard clicks have no position.
  const from = event.detail
    ? { x: event.clientX, y: event.clientY }
    : undefined;
  if (command) run(command, from);
  if (command?.stay) options()[Number(item.dataset.commandIndex)]?.focus();
};

if (globalThis.document) {
  document.addEventListener('keydown', key);
  document.addEventListener('click', click);
  document.addEventListener('input', (event) => {
    if (!config || event.target !== input()) return;
    active = 0;
    render();
  });
  document.addEventListener('astro:before-swap', leave);
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', (event) => event.persisted && refresh());
  document.addEventListener('astro:page-load', refresh);
  refresh();
}
