// The page as a platform game. Nothing is built for it: the platforms are the
// page's real headings, buttons, pictures and cards, read where they are drawn.
import { begin, clamp, make, onScreen, shown } from './page-effects.js';

const SOLID =
  'h1,h2,h3,p,img,button,label,input,select,textarea,li,dt,dd,article,figure,main a,header a,footer a';
const ALIEN = [
  '..gggggg..',
  '.gggggggg.',
  'gggggggggg',
  'gkkggggkkg',
  'gkkkggkkkg',
  '.gkkggkkg.',
  '.gggggggg.',
  '..ggkkgg..',
  '...gggg...',
  '..pppppp..',
  '.pppppppp.',
  '.g.pppp.g.',
];
const LEGS = ['...g..g...', '..g....g..', '....gg....'];
const INK = { g: '#39ff5a', k: '#05070c', p: '#8c9dff' };

export function level(options) {
  const root = document.documentElement;
  const touch = matchMedia('(pointer: coarse)').matches;
  const session = begin(
    touch
      ? 'Collect the stars, then drop down to the ship.'
      : 'Arrow keys to run and drop, space to jump. The ship waits at the bottom.',
    'Quit',
    { ...options, done: () => options.done?.(won) },
  );
  let won = false;
  root.setAttribute(options.retro, 'true');
  const layer = make('div', 'effect-layer effect-layer--level', document.body);
  const canvas = make('canvas', 'effect-canvas', layer);
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(devicePixelRatio || 1, 2);
  let W = 0;
  let H = 0;
  const draw = canvas.getContext('2d');
  const fit = () => {
    W = innerWidth;
    H = innerHeight;
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    draw.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  fit();
  session.on(window, 'resize', fit);
  const smooth = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  const startedAt = scrollY;
  scrollTo(0, 0);
  session.clean = () => {
    layer.remove();
    root.removeAttribute(options.retro);
    scrollTo(0, won ? scrollY : startedAt);
    root.style.scrollBehavior = smooth;
    if (!root.getAttribute('style')) root.removeAttribute('style');
  };
  const ship = new Image();
  ship.src = options.ship;

  // Outermost solid things only, so a card is one platform.
  const solids = [];
  for (const element of document.querySelectorAll(SOLID)) {
    if (
      element.closest(
        'dialog,.effect-bar,.effect-layer,[aria-hidden="true"],.skip-link',
      )
    )
      continue;
    if (solids.some((other) => other.contains(element))) continue;
    solids.push(element);
  }
  const stars = solids
    .filter((element) => /^(H[1-3]|BUTTON|A|LI)$/.test(element.tagName))
    .filter((element) => element.closest('main'))
    .map((element, index) => ({
      element,
      off: ((index * 37) % 60) / 100 + 0.2,
    }));
  const player = {
    x: 40,
    y: 10,
    vx: 0,
    vy: 0,
    way: 1,
    step: 0,
    on: null,
    jumps: 0,
  };
  const held = { left: false, right: false, down: false };
  let jump = 0;
  const keys = {
    ArrowLeft: 'left',
    a: 'left',
    ArrowRight: 'right',
    d: 'right',
    ArrowDown: 'down',
    s: 'down',
  };
  session.on(
    document,
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (keys[event.key]) held[keys[event.key]] = true;
      else if ([' ', 'ArrowUp', 'w'].includes(event.key)) {
        if (!event.repeat) jump = 0.13;
      } else return;
      event.preventDefault();
    },
    { capture: true },
  );
  session.on(
    document,
    'keyup',
    (event) => {
      if (keys[event.key]) held[keys[event.key]] = false;
      // Space must not press the focused Quit button.
      if (event.key === ' ') event.preventDefault();
      if (event.key === ' ' && player.vy < -260) player.vy *= 0.5;
    },
    { capture: true },
  );
  if (touch) {
    const pad = make('div', 'effect-pad', layer);
    for (const [name, text] of [
      ['left', '◀'],
      ['right', '▶'],
      ['down', '▼'],
      ['jump', 'Jump'],
    ]) {
      const key = make('button', `effect-pad__${name}`, pad, text);
      key.type = 'button';
      key.setAttribute(
        'aria-label',
        {
          left: 'Run left',
          right: 'Run right',
          down: 'Drop down',
          jump: 'Jump',
        }[name],
      );
      session.on(key, 'pointerdown', (event) => {
        event.preventDefault();
        key.setPointerCapture(event.pointerId);
        if (name === 'jump') jump = 0.13;
        else held[name] = true;
      });
      for (const type of ['pointerup', 'pointercancel'])
        session.on(key, type, () => name !== 'jump' && (held[name] = false));
    }
  }
  const wide = 26;
  const high = 34;
  const got = new Set();
  const sparks = [];
  let clock = 0;
  let scrolled = scrollY;
  let finished = 0;
  const sprite = () => {
    const pixel = wide / 10;
    const x = Math.round(player.x);
    const y = Math.round(player.y);
    const legs =
      LEGS[
        player.on
          ? Math.abs(player.vx) > 20
            ? 1 + (Math.floor(player.step) % 2)
            : 0
          : 1
      ];
    [...ALIEN, legs].forEach((row, r) =>
      [...row].forEach((ink, c) => {
        if (ink === '.') return;
        draw.fillStyle = INK[ink];
        draw.fillRect(
          x + (player.way > 0 ? c : 9 - c) * pixel,
          y + r * (high / 13),
          pixel + 0.4,
          high / 13 + 0.4,
        );
      }),
    );
  };
  const star = (x, y, size) => {
    draw.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? size * 0.45 : size;
      const turn = (i / 10) * Math.PI * 2 - Math.PI / 2;
      draw.lineTo(x + Math.cos(turn) * r, y + Math.sin(turn) * r);
    }
    draw.closePath();
    draw.fill();
  };
  session.loop((dt) => {
    clock += dt;
    // The page moved under the player: keep both together.
    player.y -= scrollY - scrolled;
    scrolled = scrollY;
    const boxes = [];
    for (const element of solids) {
      const box = element.getBoundingClientRect();
      if (onScreen(box) && shown(element))
        boxes.push({ element, left: box.left, right: box.right, top: box.top });
    }
    const floor = root.scrollHeight - scrollY;
    // Standing on something that moves carries you with it.
    if (player.on) {
      const same = boxes.find(({ element }) => element === player.on);
      if (same) player.y = same.top - high;
    }
    if (!finished) {
      const want = (held.right - held.left) * 330;
      player.vx +=
        (want - player.vx) * (1 - Math.exp(-dt * (player.on ? 14 : 7)));
      if (want) player.way = Math.sign(want);
    }
    jump -= dt;
    // Wide text would be a floor with no way past it, so every platform lets go.
    if (held.down && player.on && player.on !== document.body && !finished) {
      player.y += 8;
      player.on = null;
    }
    if (player.on) player.jumps = 0;
    if (jump > 0 && player.jumps < 2 && !finished) {
      player.vy = player.jumps ? -640 : -760;
      player.jumps++;
      player.on = null;
      jump = 0;
    }
    player.vy = Math.min(player.vy + 1900 * dt, 900);
    player.x = clamp(player.x + player.vx * dt, 0, W - wide);
    const feet = player.y + high;
    player.y += player.vy * dt;
    player.step += Math.abs(player.vx) * dt * 0.05;
    player.on = null;
    if (player.vy >= 0)
      for (const box of boxes)
        if (
          player.x + wide > box.left + 3 &&
          player.x < box.right - 3 &&
          feet <= box.top + 5 &&
          player.y + high >= box.top
        ) {
          player.y = box.top - high;
          player.vy = 0;
          player.on = box.element;
          break;
        }
    if (player.y + high >= floor - 6) {
      player.y = floor - 6 - high;
      player.vy = 0;
      player.on = document.body;
    }
    draw.clearRect(0, 0, W, H);
    for (const box of boxes) {
      draw.fillStyle = box.element === player.on ? '#39ff5a' : '#39ff5a88';
      draw.fillRect(box.left, box.top - 2, box.right - box.left, 3);
    }
    for (const item of stars) {
      if (got.has(item)) continue;
      const box = boxes.find(({ element }) => element === item.element);
      if (!box) continue;
      const x = box.left + (box.right - box.left) * item.off;
      const y = box.top - 24 + Math.sin(clock * 4 + item.off * 20) * 4;
      draw.fillStyle = '#ffc46b';
      star(x, y, 10);
      if (
        Math.abs(x - player.x - wide / 2) < 24 &&
        Math.abs(y - player.y - high / 2) < 30
      ) {
        got.add(item);
        for (let i = 0; i < 12; i++)
          sparks.push({
            x,
            y,
            vx: Math.cos(i) * 190,
            vy: Math.sin(i) * 190 - 90,
            life: 0.6,
          });
        session.say(`${got.size} of ${stars.length} stars`);
      }
    }
    for (const spark of sparks) {
      spark.life -= dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 500 * dt;
      if (spark.life > 0) {
        draw.fillStyle = '#ffc46b';
        draw.fillRect(spark.x, spark.y, 4, 4);
      }
    }
    // The way out waits at the very bottom of the page.
    const big = Math.min(300, W * 0.6);
    const out = { x: W - big / 2 - 10, y: floor - big / 2 - finished * 700 };
    if (ship.complete && out.y - big < H)
      draw.drawImage(
        ship,
        out.x - big / 2,
        out.y - big / 2 + Math.sin(clock * 2) * 5,
        big,
        big,
      );
    if (
      !finished &&
      // Anywhere under the ship counts, right up to the edge of the page.
      Math.abs(player.x + wide / 2 - out.x) < big * 0.55 &&
      player.y > floor - big * 0.6
    )
      finished = 0.001;
    if (finished) {
      finished += dt;
      player.vy = -520;
      player.x += (out.x - wide / 2 - player.x) * 0.1;
      won = true;
      session.say(
        `You made it in ${Math.round(clock - finished)} seconds with ${got.size} of ${stars.length} stars.`,
      );
      if (finished > 1.8) return session.finish();
    }
    sprite();
    if (!finished) {
      const aim = scrollY + player.y - H * 0.45;
      const next = scrollY + (aim - scrollY) * (1 - Math.exp(-dt * 6));
      scrollTo(0, Math.round(next));
    }
  });
}
