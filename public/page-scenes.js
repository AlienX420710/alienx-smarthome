// Three larger effects, downloaded when asked for: the page's own letters as
// falling code, a real request drawn as a trip, and a live look under the hood.
import {
  begin,
  clamp,
  easeOut,
  make,
  onScreen,
  shown,
} from './page-effects.js';

const night = (className) => {
  const layer = make('div', `effect-layer ${className}`, document.body);
  return layer;
};
const canvasIn = (layer) => {
  const canvas = make('canvas', 'effect-canvas', layer);
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  return context;
};

// ----------------------------------------------------------------- matrix

const GLYPHS =
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ012345789';
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

function letters(limit) {
  const found = [];
  const parents = new Set();
  for (const region of document.querySelectorAll(
    'body > header, main, body > footer',
  )) {
    const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!node.data.trim() || parent.closest('dialog,script,style,noscript'))
        continue;
      if (!onScreen(parent.getBoundingClientRect()) || !shown(parent)) continue;
      const style = getComputedStyle(parent);
      for (let i = 0; i < node.data.length; i++) {
        if (/\s/.test(node.data[i])) continue;
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getBoundingClientRect();
        if (!onScreen({ ...rect(box), width: 9, height: 9 })) continue;
        parents.add(parent);
        found.push({
          letter: node.data[i],
          x: box.left,
          y: box.top + box.height / 2,
          size: parseFloat(style.fontSize),
          font: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
          color: style.color,
        });
      }
    }
  }
  // Too many to draw: keep every heading letter and thin out the small print.
  const chance = limit / found.length;
  return {
    parents,
    all: found.filter((it) => it.size > 30 || Math.random() < chance),
  };
}
const rect = ({ left, top, right, bottom }) => ({ left, top, right, bottom });

export function matrix(options) {
  const session = begin(
    'These are the letters you were reading.',
    'Stop',
    options,
  );
  const { all, parents } = letters(innerWidth < 700 ? 700 : 1300);
  const layer = night('effect-layer--matrix');
  const dark = make('div', 'effect-dark', layer);
  const draw = canvasIn(layer);
  const property = '-webkit-text-fill-color';
  const before = [...parents].map((element) => [
    element,
    element.style.getPropertyValue(property),
    element.style.getPropertyPriority(property),
  ]);
  for (const [element] of before)
    element.style.setProperty(property, 'transparent', 'important');
  session.clean = () => {
    for (const [element, value, priority] of before)
      if (value) element.style.setProperty(property, value, priority);
      else element.style.removeProperty(property);
    layer.remove();
  };
  const W = innerWidth;
  const H = innerHeight;
  const column = 17;
  for (const it of all) {
    it.lane = Math.round(it.x / column) * column;
    it.turn = 0.15 + Math.random() * 0.9;
    it.drop = 0.7 + Math.random() * 1.3;
    it.speed = 190 + Math.random() * 420;
    it.at = it.y;
    it.sign = glyph();
    it.home = Math.random() * 0.9;
  }
  const RAIN = 7;
  let leave = RAIN;
  let time = 0;
  session.goodbye = () => {
    leave = Math.min(leave, time);
    session.label('Skip');
  };
  session.loop((dt) => {
    time += dt;
    const back = time - leave;
    dark.style.opacity =
      back > 0
        ? 1 - clamp((back - 0.7) / 1.2, 0, 1)
        : clamp((time - 0.2) / 1.1, 0, 1);
    // Fading what is already drawn leaves a tail behind every letter.
    if (time < 0.7 || back > 0.4) draw.clearRect(0, 0, W, H);
    else {
      draw.globalCompositeOperation = 'destination-out';
      draw.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-dt * 9)})`;
      draw.fillRect(0, 0, W, H);
      draw.globalCompositeOperation = 'source-over';
    }
    draw.textBaseline = 'middle';
    let settled = 0;
    for (const it of all) {
      if (back > 0) {
        it.from ??= { x: it.falling ? it.lane : it.x, y: it.at };
        const t = clamp((back - it.home * 0.7) / 0.85, 0, 1);
        const e = easeOut(t);
        const done = t > 0.72;
        draw.font = done ? it.font : `${15 + (it.size - 15) * e}px monospace`;
        draw.fillStyle = done ? it.color : '#58ff7a';
        draw.fillText(
          done ? it.letter : it.sign,
          it.from.x + (it.x - it.from.x) * e,
          it.from.y + (it.y - it.from.y) * e,
        );
        if (t >= 1) settled++;
        continue;
      }
      if (time < it.turn) {
        draw.font = it.font;
        draw.fillStyle = it.color;
        draw.fillText(it.letter, it.x, it.y);
        continue;
      }
      if (Math.random() < dt * 7) it.sign = glyph();
      if (time < it.drop) {
        draw.font = `${it.size}px monospace`;
        draw.fillStyle = '#58ff7a';
        draw.fillText(it.sign, it.x, it.y);
        continue;
      }
      it.falling = true;
      it.at += it.speed * dt;
      if (it.at > H + 20) {
        it.at = -20 - Math.random() * 120;
        it.lane = Math.floor((Math.random() * W) / column) * column;
      }
      draw.font = '16px monospace';
      draw.fillStyle = it.speed > 540 ? '#d8ffe0' : '#58ff7a';
      draw.fillText(it.sign, it.lane, it.at);
    }
    if (back > 0 && (settled === all.length || back > 3)) session.finish();
  });
}

// ------------------------------------------------------------------ trace

const placeOf = (code, places) =>
  places?.[code] ?? (code ? `the ${code} data center` : 'the nearest server');

// One real request, timed here. Only the city that answered is read.
export async function measure(url, signal) {
  const at = new URL(url, location.href);
  at.searchParams.set('t', Math.random().toString(36).slice(2));
  const start = performance.now();
  const reply = await fetch(at, { cache: 'no-store', signal });
  const text = await reply.text();
  const time = performance.now() - start;
  return {
    time,
    ok: reply.ok,
    city:
      /^colo=([A-Z]{3})$/m.exec(text)?.[1] ??
      /-([A-Z]{3})$/.exec(reply.headers.get('cf-ray') ?? '')?.[1] ??
      null,
  };
}

export function trace(options) {
  const session = begin('Sending a real request…', 'Close', options);
  const layer = night('effect-layer--night');
  layer.setAttribute('aria-hidden', 'true');
  const draw = canvasIn(layer);
  session.clean = () => layer.remove();
  const W = innerWidth;
  const H = innerHeight;
  const tall = W < 760;
  const a = tall ? { x: W / 2, y: H * 0.72 } : { x: W * 0.17, y: H * 0.56 };
  const b = tall ? { x: W / 2, y: H * 0.2 } : { x: W * 0.83, y: H * 0.42 };
  const bend = tall ? { x: W * 0.36, y: 0 } : { x: 0, y: H * 0.3 };
  const path = (t, side) => {
    const u = 1 - t;
    const mx = (a.x + b.x) / 2 + bend.x * side;
    const my = (a.y + b.y) / 2 - bend.y * side;
    return [
      u * u * a.x + 2 * u * t * mx + t * t * b.x,
      u * u * a.y + 2 * u * t * my + t * t * b.y,
    ];
  };
  const dots = Array.from({ length: 160 }, () => [
    Math.random() * W,
    Math.random() * H,
    Math.random() * 1.3 + 0.3,
  ]);
  const trips = [];
  let wrong = false;
  (async () => {
    // The first one may include setting up the connection, so it says so.
    for (let i = 0; i < 6 && !session.signal.aborted; i++) {
      const trip = await measure(options.traceUrl, session.signal);
      trips.push(trip);
      await new Promise((resolve) => setTimeout(resolve, i ? 260 : 60));
    }
  })().catch(() => (wrong = !session.signal.aborted));
  let clock = 0;
  let shown = 0;
  let at = 0;
  const SLOW = [2.6, 1.1, 1.1, 1.1, 1.1, 1.1];
  const label = (text, x, y, size, color, weight = 700) => {
    draw.font = `${weight} ${size}px Atkinson, sans-serif`;
    draw.fillStyle = color;
    draw.textAlign = 'center';
    draw.fillText(text, x, y);
  };
  const glow = (x, y, radius, color) => {
    const light = draw.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, 'transparent');
    draw.fillStyle = light;
    draw.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  const median = (list) =>
    [...list].sort((x, y) => x - y)[Math.floor(list.length / 2)];
  session.loop((dt) => {
    clock += dt;
    draw.clearRect(0, 0, W, H);
    draw.fillStyle = '#8c9dff';
    for (const [x, y, size] of dots) {
      draw.globalAlpha = 0.25 + size * 0.25;
      draw.fillRect(x, y, size, size);
    }
    draw.globalAlpha = 1;
    const trip = trips[shown];
    if (trip) at += options.still ? 9 : dt / SLOW[Math.min(shown, 5)];
    const t = trip ? clamp(at, 0, 1) : 0;
    for (const side of [1, -1]) {
      draw.beginPath();
      for (let i = 0; i <= 60; i++) draw.lineTo(...path(i / 60, side));
      draw.strokeStyle = '#26304f';
      draw.lineWidth = 2;
      draw.stroke();
    }
    const out = clamp(t * 2, 0, 1);
    const home = clamp(t * 2 - 1, 0, 1);
    const comet = (part, side, reverse, color) => {
      if (part <= 0) return;
      draw.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const p = part - i * 0.012;
        if (p < 0) break;
        const q = Math.max(0, p - 0.014);
        draw.beginPath();
        draw.moveTo(...path(reverse ? 1 - p : p, side));
        draw.lineTo(...path(reverse ? 1 - q : q, side));
        draw.globalAlpha = 1 - i / 26;
        draw.lineWidth = 7 * (1 - i / 30);
        draw.strokeStyle = color;
        draw.stroke();
      }
      draw.globalAlpha = 1;
      const [x, y] = path(reverse ? 1 - part : part, side);
      glow(x, y, 46, `${color}99`);
    };
    if (t < 0.5) comet(out, 1, false, '#39ff5a');
    else if (t < 1) comet(home, -1, true, '#ffc46b');
    glow(a.x, a.y, 90, t >= 1 ? '#39ff5a66' : '#39ff5a22');
    glow(b.x, b.y, 110, t >= 0.5 ? '#8c9dff88' : '#8c9dff22');
    // Your device, and the building that answered.
    draw.fillStyle = '#0d1428';
    draw.strokeStyle = '#39ff5a';
    draw.lineWidth = 3;
    draw.beginPath();
    draw.roundRect(a.x - 17, a.y - 30, 34, 60, 8);
    draw.fill();
    draw.stroke();
    draw.strokeStyle = '#8c9dff';
    for (let i = 0; i < 3; i++) {
      draw.beginPath();
      draw.roundRect(b.x - 34, b.y - 31 + i * 22, 68, 18, 5);
      draw.fill();
      draw.stroke();
      draw.fillStyle = (clock * 4 + i) % 3 < 1.5 ? '#39ff5a' : '#36416a';
      draw.fillRect(b.x + 20, b.y - 25 + i * 22, 6, 6);
      draw.fillStyle = '#0d1428';
    }
    label('You', a.x, a.y + 60, 20, '#fff');
    const city = trips.find((one) => one.city)?.city;
    label(
      trips.length ? placeOf(city, options.places) : 'Finding out…',
      b.x,
      b.y - 48,
      20,
      '#fff',
    );
    if (trip) {
      const y = tall ? H * 0.47 : H * 0.5;
      label(
        `${Math.round(trip.time * t)} ms`,
        W / 2,
        y,
        tall ? 64 : 104,
        '#fff',
      );
      label(
        t < 0.5 ? 'going out' : t < 1 ? 'coming back' : 'there and back',
        W / 2,
        y + (tall ? 38 : 52),
        18,
        '#aab8dc',
        400,
      );
    }
    if (trip && at >= 1.25) {
      const times = trips.slice(0, shown + 1).map((one) => one.time);
      const place = placeOf(city, options.places);
      const usual = shown
        ? ` Usually ${Math.round(median(times))} ms over ${shown + 1} requests.`
        : '';
      session.say(
        `${place[0].toUpperCase()}${place.slice(1)} answered in ${Math.round(trip.time)} ms, slowed down here.${usual}`,
      );
      if (shown < 5 && trips[shown + 1]) {
        shown++;
        at = 0;
      }
    }
    if (wrong)
      session.say('That request got no answer. Check your connection.');
  });
}

// ------------------------------------------------------------------- hood

const size = (bytes) =>
  bytes > 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
const KINDS = {
  script: 'Code',
  css: 'Styles',
  link: 'Styles',
  img: 'Pictures',
  image: 'Pictures',
};

export function hood(options) {
  const session = begin(
    'Everything here is live, measured on your device.',
    'Close',
    options,
  );
  const layer = night('effect-layer--night effect-hood');
  session.clean = () => layer.remove();
  session.scroller = layer;
  layer.tabIndex = 0;
  layer.setAttribute('role', 'region');
  layer.setAttribute('aria-label', 'Under the hood');
  const inner = make('div', 'effect-hood__inner', layer);
  make('h2', '', inner, 'Under the hood');
  const grid = make('div', 'effect-hood__grid', inner);
  const tile = (title, wide) => {
    const box = make('section', wide ? 'is-wide' : '', grid);
    make('h3', '', box, title);
    return box;
  };
  const big = (box, text = '…') => make('p', 'effect-hood__big', box, text);
  const note = (box, text) => make('p', '', box, text);

  const frames = tile('Frames a second');
  const rate = big(frames);
  const graph = make('canvas', '', frames);
  graph.width = 320;
  graph.height = 70;
  graph.setAttribute('aria-hidden', 'true');

  const files = performance.getEntriesByType('resource');
  const page = performance.getEntriesByType('navigation')[0];
  const sums = new Map([['Page', page?.encodedBodySize ?? 0]]);
  for (const file of files) {
    const kind = /\.woff2?/.test(file.name)
      ? 'Fonts'
      : (KINDS[file.initiatorType] ?? 'Other');
    const real = /\.(webp|png|jpe?g|svg|avif)/.test(file.name)
      ? 'Pictures'
      : kind;
    sums.set(real, (sums.get(real) ?? 0) + (file.encodedBodySize || 0));
  }
  const total = [...sums.values()].reduce((x, y) => x + y, 0);
  const heavy = tile('This whole page weighs');
  big(heavy, total ? size(total) : 'Not reported');
  const bars = make('ul', 'effect-hood__bars', heavy);
  for (const [name, bytes] of [...sums].sort((x, y) => y[1] - x[1])) {
    if (bytes < 512) continue;
    const row = make('li', '', bars);
    make('span', '', row, name);
    const bar = make('i', '', row);
    bar.style.width = `${Math.max(2, (bytes / total) * 100)}%`;
    make('b', '', row, size(bytes));
  }

  const ready = tile('Ready in');
  const loaded = page?.domContentLoadedEventEnd;
  big(ready, loaded ? `${(loaded / 1000).toFixed(2)} s` : 'Not reported');
  note(
    ready,
    `${files.length + 1} files, ${document.querySelectorAll('body *').length} parts on the page.`,
  );

  const reply = tile('Nearest server');
  const answer = big(reply);
  const where = note(reply, 'Asking…');

  const health = tile('Behind the page');
  const list = make('ul', 'effect-hood__list', health);
  const release = tile('Running now');
  const version = big(release);
  const versionNote = note(release, '');
  const guard = tile('Protection on this page');
  const shields = make('ul', 'effect-hood__list', guard);
  const line = (parent, good, text) => {
    const row = make('li', good ? 'is-good' : 'is-off', parent);
    make('b', '', row, good ? 'On' : 'Not seen');
    make('span', '', row, text);
  };
  const stack = tile('Built with');
  note(stack, options.stack.replaceAll('\n', ', '));

  const get = (url) =>
    fetch(url, { cache: 'no-store', signal: session.signal });
  const offline = (parent) => make('li', '', parent, 'No answer right now.');
  get(options.statusEndpoint)
    .then((r) => r.json())
    .then(({ checks }) => {
      for (const [key, name] of options.healthNames) {
        const row = make(
          'li',
          /^(operational|configured)$/.test(checks[key]?.status)
            ? 'is-good'
            : 'is-off',
          list,
        );
        make(
          'b',
          '',
          row,
          /^(operational|configured)$/.test(checks[key]?.status)
            ? 'Ready'
            : 'Check',
        );
        make('span', '', row, name);
      }
    })
    .catch(() => offline(list));
  get(options.releaseEndpoint)
    .then((r) => r.json())
    .then((data) => {
      const revision = String(data.revision ?? data.commit ?? data.sha ?? '');
      if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('No revision');
      version.textContent = revision.slice(0, 7);
      versionNote.textContent =
        'The exact version of the public code you are looking at.';
    })
    .catch(() => {
      version.textContent = '—';
      versionNote.textContent = 'No answer right now.';
    });
  get(location.pathname)
    .then((r) => {
      for (const [name, text] of [
        ['content-security-policy', 'Only this site’s own code may run'],
        ['strict-transport-security', 'Always encrypted'],
        ['x-content-type-options', 'Files can’t pretend to be code'],
        ['permissions-policy', 'Camera, microphone and location kept off'],
      ])
        line(shields, r.headers.has(name), text);
    })
    .catch(() => offline(shields));
  const times = [];
  const ask = async () => {
    try {
      const trip = await measure(options.traceUrl, session.signal);
      times.push(trip.time);
      if (times.length > 5) times.shift();
      answer.textContent = `${Math.round(Math.min(...times))} ms`;
      where.textContent = `Best of the last ${times.length}, from ${placeOf(trip.city, options.places)}.`;
    } catch {
      if (!session.signal.aborted) where.textContent = 'No answer right now.';
    }
    if (!session.signal.aborted && times.length < 5) setTimeout(ask, 900);
  };
  ask();

  const draw = graph.getContext('2d');
  const history = [];
  let smooth = 0;
  let shownAt = 0;
  session.loop((dt, now) => {
    smooth = smooth ? smooth * 0.92 + (1 / dt) * 0.08 : 1 / dt;
    history.push(1 / dt);
    if (history.length > 160) history.shift();
    draw.clearRect(0, 0, 320, 70);
    draw.beginPath();
    history.forEach((value, i) =>
      draw.lineTo(i * 2, 68 - clamp(value / 130, 0, 1) * 64),
    );
    draw.strokeStyle = '#39ff5a';
    draw.lineWidth = 2;
    draw.stroke();
    if (now - shownAt > 400) {
      shownAt = now;
      rate.textContent = Math.round(smooth);
    }
  });
}
