// Effects a visitor can run on the page in front of them. Each one lifts copies
// of what is on screen into a layer above the page and hides the originals, so
// the page itself is never rearranged and always comes back exactly as it was.

const PIECES =
  'h1,h2,h3,p,li,figure,img,picture,svg,a,button,label,legend,input,select,textarea,summary,blockquote,pre,dt,dd,small,strong,span';
const COPIED = [
  'align-items align-self appearance aspect-ratio background-color background-image background-position background-repeat background-size',
  'border-bottom border-left border-radius border-right border-top box-shadow box-sizing color column-gap display fill flex-direction flex-grow',
  'flex-shrink flex-wrap font-family font-size font-style font-variant-numeric font-weight grid-template-columns height justify-content letter-spacing',
  'line-height list-style-type margin-bottom margin-left margin-right margin-top object-fit object-position opacity order overflow-wrap padding-bottom',
  'padding-left padding-right padding-top row-gap stroke stroke-linecap stroke-linejoin stroke-width text-align text-decoration text-transform text-wrap',
  'vertical-align white-space width',
]
  .join(' ')
  .split(' ');
const LIMIT = 70;

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const easeIn = (t) => t * t * t;
export const easeOut = (t) => 1 - (1 - t) ** 3;
const springOut = (t) =>
  t >= 1 ? 1 : 1 - Math.cos(t * 7.5) * Math.exp(-t * 6.5);

export const make = (tag, className, parent, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  parent?.append(node);
  return node;
};
export const onScreen = (box) =>
  box.width > 6 &&
  box.height > 6 &&
  box.bottom > 4 &&
  box.right > 4 &&
  box.top < innerHeight - 4 &&
  box.left < innerWidth - 4;
export const shown = (element) =>
  element.checkVisibility?.({
    opacityProperty: true,
    visibilityProperty: true,
  }) ?? element.getClientRects().length > 0;

// ---------------------------------------------------------------- copies

function dress(from, to, root) {
  const style = getComputedStyle(from);
  for (const name of COPIED)
    to.style.setProperty(name, style.getPropertyValue(name));
  to.removeAttribute('class');
  to.removeAttribute('id');
  to.removeAttribute('loading');
  if (!root && style.display === 'inline') {
    to.style.removeProperty('width');
    to.style.removeProperty('height');
  }
  if (from instanceof HTMLImageElement && from.currentSrc) {
    to.removeAttribute('srcset');
    to.src = from.currentSrc;
  }
  if ('value' in from && 'value' in to && from.type !== 'file')
    to.value = from.value;
  [...from.children].forEach((child, index) => {
    if (to.children[index]) dress(child, to.children[index], false);
  });
}

function place(node, box) {
  Object.assign(node.style, {
    position: 'absolute',
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: '0',
    maxWidth: 'none',
    boxSizing: 'border-box',
    translate: 'none',
    willChange: 'transform',
  });
}

function copy(element, box, layer) {
  const node = element.cloneNode(true);
  dress(element, node, true);
  place(node, box);
  if (getComputedStyle(element).display === 'inline')
    node.style.display = 'inline-block';
  layer.append(node);
  return node;
}

// Headings come apart into words, measured where the browser really put them.
function words(heading, layer) {
  const style = getComputedStyle(heading);
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!shown(node.parentElement)) continue;
    for (const match of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const box = range.getBoundingClientRect();
      if (!onScreen(box)) continue;
      const word = make('span', '', layer, match[0]);
      for (const name of [
        'color',
        'font-family',
        'font-size',
        'font-style',
        'font-weight',
        'letter-spacing',
      ])
        word.style.setProperty(name, style.getPropertyValue(name));
      place(word, box);
      word.style.lineHeight = `${box.height}px`;
      word.style.whiteSpace = 'nowrap';
      found.push({ source: heading, node: word, box });
    }
  }
  return found;
}

const scroller = (element) => {
  for (
    let parent = element.parentElement;
    parent && parent !== document.body;
    parent = parent.parentElement
  )
    if (
      parent.scrollWidth > parent.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(parent).overflowX)
    )
      return parent;
  return null;
};

export function pickPieces() {
  const chosen = new Set();
  for (const region of document.querySelectorAll(
    'body > header, main, body > footer',
  ))
    for (const element of region.querySelectorAll(PIECES)) {
      if (chosen.size >= LIMIT) break;
      if (element.closest('dialog, [aria-hidden="true"] > *, noscript'))
        continue;
      const box = element.getBoundingClientRect();
      if (!onScreen(box) || !shown(element)) continue;
      // A box that fills the screen is a layout, not a piece.
      if (
        element.childElementCount &&
        box.width * box.height > innerWidth * innerHeight * 0.45
      )
        continue;
      const piece = scroller(element) ?? element;
      let inside = false;
      for (const other of chosen)
        if (other.contains(piece)) {
          inside = true;
          break;
        }
      if (!inside) chosen.add(piece);
    }
  return [...chosen];
}

function lift({ splitHeadings }) {
  const layer = make('div', 'effect-layer', document.body);
  layer.setAttribute('aria-hidden', 'true');
  const elements = pickPieces();
  const pieces = elements.flatMap((element) => {
    if (splitHeadings && /^H[1-3]$/.test(element.tagName))
      return words(element, layer);
    const box = element.getBoundingClientRect();
    return [{ source: element, node: copy(element, box, layer), box }];
  });
  const hidden = elements.map((element) => [
    element,
    element.style.getPropertyValue('visibility'),
    element.style.getPropertyPriority('visibility'),
  ]);
  for (const [element] of hidden)
    element.style.setProperty('visibility', 'hidden', 'important');
  return {
    layer,
    pieces,
    restore() {
      for (const [element, value, priority] of hidden)
        if (value) element.style.setProperty('visibility', value, priority);
        else element.style.removeProperty('visibility');
      layer.remove();
    },
  };
}

const move = (piece, x, y, turn, size, fade = 1) => {
  piece.node.style.transform = `translate(${x}px, ${y}px) rotate(${turn}rad) scale(${size})`;
  piece.node.style.opacity = fade;
};

// -------------------------------------------------------------- lifecycle

let running = null;

export function begin(message, action, options) {
  running?.finish();
  const focus = document.activeElement;
  const stopper = new AbortController();
  const bar = make('div', 'effect-bar', document.body);
  const text = make('p', '', bar, message);
  text.setAttribute('role', 'status');
  const button = make('button', '', bar, action);
  button.type = 'button';
  let frame = 0;
  let last = 0;
  const session = {
    bar,
    signal: stopper.signal,
    say: (value) => {
      if (text.textContent !== value) text.textContent = value;
    },
    label: (value) => (button.textContent = value),
    loop(step) {
      cancelAnimationFrame(frame);
      last = 0;
      const tick = (now) => {
        const seconds = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
        last = now;
        frame = requestAnimationFrame(tick);
        step(seconds, now);
      };
      frame = requestAnimationFrame(tick);
    },
    // Ends now, wherever the effect has got to.
    finish() {
      if (running !== session) return;
      running = null;
      cancelAnimationFrame(frame);
      stopper.abort();
      session.clean?.();
      bar.remove();
      if (focus instanceof HTMLElement && focus.isConnected)
        focus.focus({ preventScroll: true });
      options.done?.();
    },
    // Ends nicely; a second request ends at once.
    leave() {
      if (session.leaving || !session.goodbye) session.finish();
      else {
        session.leaving = true;
        session.goodbye();
      }
    },
  };
  running = session;
  const on = (target, type, run, settings) =>
    target.addEventListener(type, run, {
      signal: stopper.signal,
      ...settings,
    });
  session.on = on;
  on(button, 'click', () => session.leave());
  on(document, 'keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    session.leave();
  });
  on(document, 'astro:before-swap', () => session.finish());
  on(window, 'pagehide', () => session.finish());
  on(window, 'resize', () => {
    // A phone's address bar changes only the height.
    if (innerWidth !== width) session.finish();
  });
  const width = innerWidth;
  const still = (event) => {
    if (
      !event.target.closest?.('.effect-bar') &&
      !session.scroller?.contains(event.target)
    )
      event.preventDefault();
  };
  on(document, 'wheel', still, { passive: false });
  on(document, 'touchmove', still, { passive: false });
  on(document, 'keydown', (event) => {
    const { scroller } = session;
    const step = {
      ArrowUp: -80,
      ArrowDown: 80,
      PageUp: -innerHeight * 0.8,
      PageDown: innerHeight * 0.8,
      Home: -1e6,
      End: 1e6,
    }[event.key];
    if (step) {
      event.preventDefault();
      scroller?.scrollBy(0, step);
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      if (scroller && document.activeElement === button) scroller.focus();
      else button.focus();
    }
  });
  button.focus({ preventScroll: true });
  return session;
}

// Everything glides from wherever it is to where it belongs.
function glideHome(session, pieces, from, seconds = 0.75) {
  let time = 0;
  session.loop((dt) => {
    time += dt;
    let left = false;
    pieces.forEach((piece, index) => {
      const at = from[index];
      const t = clamp((time - (index / pieces.length) * 0.35) / seconds, 0, 1);
      const rest = 1 - easeOut(t);
      move(
        piece,
        at.x * rest,
        at.y * rest,
        at.turn * rest,
        1 + (at.size - 1) * rest,
        1,
      );
      if (t < 1) left = true;
    });
    if (!left) session.finish();
  });
}

// ------------------------------------------------------------------- beam

function beam(options) {
  const session = begin('Incoming…', 'Stop', options);
  const lifted = lift({ splitHeadings: true });
  const { layer, pieces } = lifted;
  const light = make('div', 'effect-beam', layer);
  const ship = make('img', 'effect-ship', layer);
  ship.alt = '';
  ship.src = options.ship;
  session.clean = lifted.restore;
  const size = Math.min(innerWidth * 0.92, innerHeight * 0.62, 620);
  ship.style.width = ship.style.height = `${size}px`;
  const hover = { x: innerWidth / 2, y: innerHeight * 0.27 };
  const hatch = { x: hover.x, y: hover.y + size * 0.05 };
  const order = pieces
    .map((piece) => {
      piece.x = hatch.x - piece.box.left - piece.box.width / 2;
      piece.y = hatch.y - piece.box.top - piece.box.height / 2;
      piece.spin = ((piece.box.left * 7 + piece.box.top * 3) % 7) - 3;
      return piece;
    })
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const gap = Math.min(0.09, 2.6 / Math.max(1, order.length));
  let time = 0;
  let returned = -1;
  let aboard = 0;
  session.goodbye = () => {
    returned = 0;
    session.say('Putting everything back…');
    session.label('Skip');
  };
  session.loop((dt) => {
    time += dt;
    if (returned >= 0) returned += dt;
    const arrive = easeOut(clamp(time / 1.1, 0, 1));
    const total = order.length * gap * 0.6 + 0.9;
    const go =
      returned >= 0 ? easeIn(clamp((returned - total) / 0.6, 0, 1)) : 0;
    const x =
      hover.x +
      (1 - arrive) * -innerWidth * 0.9 +
      go * innerWidth * 1.3 +
      Math.sin(time * 1.3) * 9;
    const y =
      hover.y -
      (1 - arrive) * innerHeight * 0.7 -
      go * innerHeight * 0.8 +
      Math.sin(time * 2.1) * 7;
    ship.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px) rotate(${
      (1 - arrive) * 0.5 - go * 0.4 + Math.sin(time * 1.7) * 0.03
    }rad)`;
    const on = clamp((time - 0.9) / 0.3, 0, 1) * (1 - clamp(go * 3, 0, 1));
    light.style.opacity = on * (0.82 + Math.sin(time * 31) * 0.06);
    light.style.left = `${x}px`;
    light.style.top = `${y}px`;
    let count = 0;
    order.forEach((piece, index) => {
      let t = clamp((time - 1.15 - index * gap) / 1.15, 0, 1);
      if (returned >= 0) {
        piece.reached ??= t;
        const back = clamp(
          (returned - (order.length - index) * gap * 0.6) / 0.9,
          0,
          1,
        );
        t = piece.reached * (1 - springOut(back));
      }
      const pull = returned >= 0 ? t : easeIn(t);
      const sway = Math.sin(t * 9 + index) * 46 * t * (1 - clamp(t, 0, 1));
      const shake = returned < 0 && t > 0 && t < 0.25 ? Math.sin(time * 60) : 0;
      move(
        piece,
        piece.x * pull + sway + shake * 2,
        piece.y * pull,
        piece.spin * pull + shake * 0.02,
        Math.max(0.02, 1 - 0.97 * pull),
        pull > 0.93 ? clamp((1 - pull) / 0.07, 0, 1) : 1,
      );
      if (t >= 1) count++;
    });
    if (returned >= 0) {
      if (returned > total + 0.65) session.finish();
    } else if (count !== aboard) {
      aboard = count;
      session.say(
        count === order.length
          ? `All ${count} pieces of this page are aboard.`
          : `${count} of ${order.length} pieces aboard`,
      );
      if (count === order.length) session.label('Put it back');
    }
  });
}

// ---------------------------------------------------------------- gravity

// A small rigid-body solver for rotating boxes: separating axes find the
// contact, two clipped points hold it, and repeated impulses keep a pile still.
const corners = (body) => {
  const c = Math.cos(body.turn);
  const s = Math.sin(body.turn);
  const { w, h } = body;
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ].map(([x, y]) => [body.x + x * c - y * s, body.y + x * s + y * c]);
};
const normals = (body) => {
  const c = Math.cos(body.turn);
  const s = Math.sin(body.turn);
  return [
    [s, -c],
    [c, s],
    [-s, c],
    [-c, -s],
  ];
};
const least = (from, a, b) => {
  // The face of `a` that `b` is furthest outside of, or least inside of.
  let best = -Infinity;
  let face = 0;
  from.forEach(([nx, ny], index) => {
    const [px, py] = a[index];
    let depth = Infinity;
    for (const [x, y] of b)
      depth = Math.min(depth, (x - px) * nx + (y - py) * ny);
    if (depth > best) {
      best = depth;
      face = index;
    }
  });
  return [best, face];
};
export function collide(a, b) {
  const reach = Math.hypot(a.w, a.h) + Math.hypot(b.w, b.h);
  if (!a.fixed && !b.fixed && Math.hypot(a.x - b.x, a.y - b.y) > reach)
    return null;
  const ca = corners(a);
  const cb = corners(b);
  const na = normals(a);
  const nb = normals(b);
  const [da, fa] = least(na, ca, cb);
  if (da > 0) return null;
  const [db, fb] = least(nb, cb, ca);
  if (db > 0) return null;
  const flip = db > da + 0.1;
  const [ref, refNormal, face, inc, incNormals] = flip
    ? [cb, nb, fb, ca, na]
    : [ca, na, fa, cb, nb];
  const [nx, ny] = refNormal[face];
  let turned = 0;
  let lowest = Infinity;
  incNormals.forEach(([x, y], index) => {
    const dot = x * nx + y * ny;
    if (dot < lowest) {
      lowest = dot;
      turned = index;
    }
  });
  let line = [inc[turned], inc[(turned + 1) % 4]];
  const p = ref[face];
  const q = ref[(face + 1) % 4];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const tx = (q[0] - p[0]) / length;
  const ty = (q[1] - p[1]) / length;
  const cut = (sx, sy, limit) => {
    const [m, n] = line;
    const dm = m[0] * sx + m[1] * sy - limit;
    const dn = n[0] * sx + n[1] * sy - limit;
    const kept = [];
    if (dm <= 0) kept.push(m);
    if (dn <= 0) kept.push(n);
    if (dm * dn < 0) {
      const t = dm / (dm - dn);
      kept.push([m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t]);
    }
    line = kept;
    return kept.length === 2;
  };
  if (!cut(-tx, -ty, -(p[0] * tx + p[1] * ty))) return null;
  if (!cut(tx, ty, q[0] * tx + q[1] * ty)) return null;
  const points = line
    .map(([x, y]) => ({ x, y, depth: -((x - p[0]) * nx + (y - p[1]) * ny) }))
    .filter((point) => point.depth >= 0);
  // The normal always points from `a` to `b`.
  return points.length
    ? { a, b, nx: flip ? -nx : nx, ny: flip ? -ny : ny, points }
    : null;
}

export function stepWorld(bodies, dt, gravity = 2400) {
  for (const body of bodies)
    if (!body.fixed) {
      body.vy += gravity * dt;
      body.vx *= 0.999;
      body.vt *= 0.995;
    }
  const contacts = [];
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      if (bodies[i].fixed && bodies[j].fixed) continue;
      const contact = collide(bodies[i], bodies[j]);
      if (contact) contacts.push(contact);
    }
  for (const contact of contacts) {
    const { a, b, nx, ny } = contact;
    for (const point of contact.points) {
      point.ax = point.x - a.x;
      point.ay = point.y - a.y;
      point.bx = point.x - b.x;
      point.by = point.y - b.y;
      const weight = (dx, dy) => {
        const ra = point.ax * dy - point.ay * dx;
        const rb = point.bx * dy - point.by * dx;
        return 1 / (a.im + b.im + ra * ra * a.ii + rb * rb * b.ii);
      };
      point.mn = weight(nx, ny);
      point.mt = weight(-ny, nx);
      point.pn = point.pt = 0;
      const [vx, vy] = relative(a, b, point);
      const speed = vx * nx + vy * ny;
      point.target =
        Math.min(260, (Math.max(0, point.depth - 0.6) * 0.18) / dt) +
        (speed < -260 ? -speed * 0.22 : 0);
    }
  }
  for (let round = 0; round < 12; round++)
    for (const { a, b, nx, ny, points } of contacts)
      for (const point of points) {
        let [vx, vy] = relative(a, b, point);
        const before = point.pn;
        point.pn = Math.max(
          0,
          before + (point.target - (vx * nx + vy * ny)) * point.mn,
        );
        push(a, b, point, nx, ny, point.pn - before);
        [vx, vy] = relative(a, b, point);
        const limit = point.pn * 0.45;
        const old = point.pt;
        point.pt = clamp(old - (vx * -ny + vy * nx) * point.mt, -limit, limit);
        push(a, b, point, -ny, nx, point.pt - old);
      }
  for (const body of bodies) {
    if (body.fixed) continue;
    // Let a settled pile come to rest instead of trembling.
    if (Math.hypot(body.vx, body.vy) < 24 && Math.abs(body.vt) < 0.3) {
      body.vx *= 0.9;
      body.vy *= 0.9;
      body.vt *= 0.9;
    }
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.turn += body.vt * dt;
  }
}
const relative = (a, b, p) => [
  b.vx - b.vt * p.by - a.vx + a.vt * p.ay,
  b.vy + b.vt * p.bx - a.vy - a.vt * p.ax,
];
const push = (a, b, p, x, y, amount) => {
  a.vx -= x * amount * a.im;
  a.vy -= y * amount * a.im;
  a.vt -= (p.ax * y - p.ay * x) * amount * a.ii;
  b.vx += x * amount * b.im;
  b.vy += y * amount * b.im;
  b.vt += (p.bx * y - p.by * x) * amount * b.ii;
};
export function box(x, y, width, height, fixed = false) {
  const mass = (width * height) / 1000 + 1;
  return {
    x,
    y,
    w: width / 2,
    h: height / 2,
    turn: 0,
    vx: 0,
    vy: 0,
    vt: 0,
    fixed,
    im: fixed ? 0 : 1 / mass,
    ii: fixed ? 0 : 12 / (mass * (width * width + height * height)),
  };
}

function gravity(options) {
  const session = begin('Grab something and throw it.', 'Put it back', options);
  const lifted = lift({ splitHeadings: true });
  const { layer, pieces } = lifted;
  session.clean = lifted.restore;
  layer.classList.add('effect-layer--grab');
  const W = innerWidth;
  const H = innerHeight;
  const bodies = pieces.map(({ box: at }, index) => {
    const body = box(
      at.left + at.width / 2,
      at.top + at.height / 2,
      Math.max(8, at.width),
      // Words keep room above and below their letters; collide with the letters.
      Math.max(
        8,
        at.height * (pieces[index].node.tagName === 'SPAN' ? 0.7 : 1),
      ),
    );
    body.vt = ((index % 5) - 2) * 0.35;
    body.vx = ((index % 7) - 3) * 14;
    body.wait = 0.15 + (1 - clamp(at.top / H, 0, 1)) * 0.5;
    return body;
  });
  const walls = [
    box(W / 2, H + 200, W + 4000, 400, true),
    box(-200, H / 2 - 2000, 400, H + 6000, true),
    box(W + 200, H / 2 - 2000, 400, H + 6000, true),
  ];
  // The button to put it all back is part of the ground, so nothing hides it.
  const bar = document.querySelector('.effect-bar')?.getBoundingClientRect();
  if (bar)
    walls.push(
      box(bar.left + bar.width / 2, bar.top + 200, bar.width, 400, true),
    );
  let held = null;
  session.on(layer, 'pointerdown', (event) => {
    event.preventDefault();
    for (let i = bodies.length - 1; i >= 0; i--) {
      const body = bodies[i];
      const dx = event.clientX - body.x;
      const dy = event.clientY - body.y;
      const c = Math.cos(-body.turn);
      const s = Math.sin(-body.turn);
      const x = dx * c - dy * s;
      const y = dx * s + dy * c;
      if (Math.abs(x) > body.w + 10 || Math.abs(y) > body.h + 10) continue;
      held = { body, x, y, px: event.clientX, py: event.clientY };
      body.wait = 0;
      layer.append(pieces[i].node);
      layer.setPointerCapture(event.pointerId);
      layer.classList.add('is-holding');
      return;
    }
  });
  session.on(layer, 'pointermove', (event) => {
    if (held) {
      held.px = event.clientX;
      held.py = event.clientY;
    }
  });
  const drop = () => {
    held = null;
    layer.classList.remove('is-holding');
  };
  session.on(layer, 'pointerup', drop);
  session.on(layer, 'pointercancel', drop);
  session.goodbye = () => {
    drop();
    session.label('Skip');
    glideHome(
      session,
      pieces,
      bodies.map((body, index) => ({
        x: body.x - pieces[index].box.left - pieces[index].box.width / 2,
        y: body.y - pieces[index].box.top - pieces[index].box.height / 2,
        turn: Math.atan2(Math.sin(body.turn), Math.cos(body.turn)),
        size: 1,
      })),
    );
  };
  const pull = (dt) => {
    const { body, x, y } = held;
    const c = Math.cos(body.turn);
    const s = Math.sin(body.turn);
    const rx = x * c - y * s;
    const ry = x * s + y * c;
    const wantX = clamp((held.px - body.x - rx) * 18, -3200, 3200);
    const wantY = clamp((held.py - body.y - ry) * 18, -3200, 3200);
    const share = 1 / (body.im + (rx * rx + ry * ry) * body.ii);
    const fx =
      (wantX - (body.vx - body.vt * ry)) * share * Math.min(1, dt * 40);
    const fy =
      (wantY - (body.vy + body.vt * rx)) * share * Math.min(1, dt * 40);
    body.vx += fx * body.im;
    body.vy += fy * body.im;
    body.vt += (rx * fy - ry * fx) * body.ii;
    body.vt *= 0.97;
  };
  let owed = 0;
  let clock = 0;
  session.loop((dt) => {
    owed = Math.min(owed + dt, 0.05);
    const step = 1 / 120;
    while (owed >= step) {
      owed -= step;
      clock += step;
      const falling = bodies.filter((body) => clock > body.wait);
      if (held) pull(step);
      stepWorld([...falling, ...walls], step);
      for (const body of falling) {
        // Nothing may be lost through a wall.
        body.x = clamp(body.x, 0, W);
        body.y = Math.min(body.y, H);
      }
    }
    bodies.forEach((body, index) => {
      const { box: at } = pieces[index];
      move(
        pieces[index],
        body.x - at.left - at.width / 2,
        body.y - at.top - at.height / 2,
        body.turn,
        1,
      );
    });
  });
}

// ------------------------------------------------------------------- xray

const kilobytes = (bytes) =>
  bytes < 1024 ? `${bytes} bytes` : `${Math.round(bytes / 1024)} KB`;
const weight = (url) => {
  const entry = performance.getEntriesByName(url)[0];
  return entry?.encodedBodySize || entry?.decodedBodySize || 0;
};
function describe(source, kind) {
  const box = source.getBoundingClientRect();
  const size = `${Math.round(box.width)} × ${Math.round(box.height)}`;
  if (kind === 'canvas')
    return `Drawn live by your graphics chip, ${size}. No picture was downloaded for it.`;
  if (kind === 'box')
    return `A layer holding ${source.querySelectorAll('*').length} parts, ${size}`;
  const image = source.matches('img') ? source : source.querySelector('img');
  if (kind === 'picture' && image) {
    const bytes = weight(image.currentSrc);
    return `Picture, ${image.naturalWidth} × ${image.naturalHeight}${bytes ? `, ${kilobytes(bytes)}` : ''}`;
  }
  if (kind === 'control') {
    const link = source.closest('a[href]') ?? source.querySelector('a[href]');
    return `${link ? `Link to ${new URL(link.href).host === location.host ? new URL(link.href).pathname : new URL(link.href).host}` : 'Something you can press'}, ${size}`;
  }
  const style = getComputedStyle(source);
  const letters = source.textContent.trim().length;
  return `${/^H\d$/.test(source.tagName) ? 'Heading' : 'Text'}, ${letters} letters, ${style.fontFamily.split(',')[0].replaceAll(/["']/g, '')} at ${Math.round(parseFloat(style.fontSize))} pixels`;
}
function pageWeight() {
  const files = performance.getEntriesByType('resource');
  const page = performance.getEntriesByType('navigation')[0];
  const bytes = [page, ...files].reduce(
    (sum, entry) => sum + (entry?.encodedBodySize || 0),
    0,
  );
  return `${document.querySelectorAll('body *').length} parts${bytes ? `, ${kilobytes(bytes)} in all` : ''}`;
}

function xray(options) {
  const summary = `This page: ${pageWeight()}. Drag to look around, tap a layer.`;
  const session = begin(summary, 'Put it back', options);
  const layer = make('div', 'effect-layer effect-layer--xray', document.body);
  layer.setAttribute('aria-hidden', 'true');
  const scene = make('div', 'effect-scene', layer);
  const sheet = make('div', 'effect-plate', scene);
  const page = getComputedStyle(document.body).backgroundColor;
  sheet.style.backgroundColor = page;
  place(sheet, { left: 0, top: 0, width: innerWidth, height: innerHeight });
  const plates = [];
  const add = (source, node, kind, height) => {
    node.classList.add('effect-plate');
    scene.append(node);
    plates.push({ source, node, kind, height });
  };
  const visible = (box) => ({
    left: Math.max(0, box.left),
    top: Math.max(0, box.top),
    width: Math.min(innerWidth, box.right) - Math.max(0, box.left),
    height: Math.min(innerHeight, box.bottom) - Math.max(0, box.top),
  });
  const pieces = pickPieces();
  // The boxes behind the words and pictures.
  for (const element of document.querySelectorAll(
    'body > header, main, main *, body > footer',
  )) {
    if (plates.length > 24) break;
    const box = element.getBoundingClientRect();
    if (!onScreen(box) || !shown(element)) continue;
    if (pieces.some((piece) => piece === element || piece.contains(element)))
      continue;
    const style = getComputedStyle(element);
    if (element instanceof HTMLCanvasElement) {
      const at = visible(box);
      const node = document.createElement('canvas');
      node.width = element.width;
      node.height = element.height;
      node.getContext('2d')?.drawImage(element, 0, 0);
      place(node, { ...at, width: box.width, height: box.height });
      node.style.backgroundImage = style.backgroundImage;
      add(element, node, 'canvas', 0.16);
      continue;
    }
    if (
      style.backgroundImage === 'none' &&
      /rgba\(.*, 0\)|transparent/.test(style.backgroundColor)
    )
      continue;
    const node = document.createElement('div');
    place(node, visible(box));
    node.style.backgroundColor = style.backgroundColor;
    node.style.backgroundImage = style.backgroundImage;
    node.style.borderRadius = style.borderRadius;
    add(element, node, 'box', 0.06 + plates.length * 0.025);
  }
  for (const element of pieces) {
    const box = element.getBoundingClientRect();
    const node = copy(element, box, scene);
    const kind = element.matches('a,button,label,input,select,textarea,summary')
      ? 'control'
      : element.matches('img,picture,figure,svg')
        ? 'picture'
        : element.querySelector('a,button')
          ? 'control'
          : 'text';
    add(element, node, kind, { picture: 0.45, text: 0.7, control: 1 }[kind]);
  }
  session.clean = () => layer.remove();
  const turn = { x: 0, z: 0, open: 0 };
  const want = innerWidth < 700 ? { x: 0.86, z: -0.38 } : { x: 0.88, z: -0.46 };
  let goal = 1;
  let drag = null;
  session.on(layer, 'pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, far: 0, at: event.target };
    layer.setPointerCapture(event.pointerId);
  });
  session.on(layer, 'pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.far += Math.abs(dx) + Math.abs(dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    want.z = clamp(want.z - dx * 0.006, -1.5, 1.5);
    want.x = clamp(want.x - dy * 0.005, 0, 1.4);
  });
  session.on(layer, 'pointerup', () => {
    const plate =
      drag?.far < 8 && plates.find(({ node }) => node.contains(drag.at));
    drag = null;
    for (const { node } of plates) node.classList.remove('is-picked');
    if (!plate) return session.say(summary);
    plate.node.classList.add('is-picked');
    session.say(`${describe(plate.source, plate.kind)}.`);
  });
  session.on(layer, 'pointercancel', () => (drag = null));
  session.goodbye = () => {
    goal = 0;
    session.label('Skip');
  };
  const depth = clamp(innerWidth * 0.36, 210, 430);
  const draw = () => {
    const scale = 1 - 0.36 * turn.open;
    scene.style.transform = `translateY(${innerHeight * 0.06 * turn.open}px) scale(${scale}) rotateX(${turn.x}rad) rotateZ(${turn.z}rad)`;
    for (const plate of plates)
      plate.node.style.transform = `translateZ(${plate.height * depth * turn.open}px)`;
  };
  if (options.still) {
    Object.assign(turn, want, { open: 1 });
    session.goodbye = null;
    draw();
    session.loop(() => {
      Object.assign(turn, want);
      draw();
    });
    return;
  }
  session.loop((dt) => {
    const ease = 1 - Math.exp(-dt * (goal ? 5 : 8));
    turn.open += (goal - turn.open) * ease;
    turn.x += (want.x * goal - turn.x) * (1 - Math.exp(-dt * 9));
    turn.z += (want.z * goal - turn.z) * (1 - Math.exp(-dt * 9));
    draw();
    if (!goal && turn.open < 0.004) session.finish();
  });
}

// ----------------------------------------------------------------- lights

let finger = null;
globalThis.document?.addEventListener(
  'pointerdown',
  (event) =>
    (finger = { x: event.clientX, y: event.clientY, at: event.timeStamp }),
  { capture: true, passive: true },
);

function lights(options) {
  const root = document.documentElement;
  const dark =
    getComputedStyle(root).colorScheme.trim() === 'dark' ||
    (getComputedStyle(root).colorScheme.includes('dark') &&
      matchMedia('(prefers-color-scheme: dark)').matches);
  const change = () => options.setTheme(dark ? 'light' : 'dark');
  if (options.still || !document.startViewTransition) {
    change();
    options.done?.();
    return;
  }
  const x = options.from?.x ?? finger?.x ?? innerWidth / 2;
  const y = options.from?.y ?? finger?.y ?? innerHeight / 3;
  const far = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  root.dataset.effectLights = '';
  const transition = document.startViewTransition(change);
  transition.ready
    .then(() =>
      root.animate(
        {
          clipPath: [
            `circle(0 at ${x}px ${y}px)`,
            `circle(${far}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 900,
          easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    )
    .catch(() => {});
  transition.finished
    .catch(() => {})
    .then(() => {
      delete root.dataset.effectLights;
      options.done?.();
    });
}

const effects = { beam, gravity, xray, lights };
// Bigger ones are downloaded only when somebody asks for them.
const elsewhere = {
  matrix: './page-scenes.js',
  trace: './page-scenes.js',
  hood: './page-scenes.js',
  level: './page-level.js',
};
const MOVING = ['beam', 'gravity', 'matrix', 'level'];

// `still` is set when the visitor has turned motion off. Effects that are
// nothing but motion report that instead of running.
export async function runEffect(name, options) {
  if (options.still && MOVING.includes(name)) return false;
  let run = Object.hasOwn(effects, name) ? effects[name] : null;
  if (!run && Object.hasOwn(elsewhere, name))
    run = (await import(elsewhere[name]))[name];
  if (!run || options.signal?.aborted) return false;
  // Next frame: a live canvas can only be copied in the frame that drew it.
  requestAnimationFrame(() => {
    if (!options.signal?.aborted) run(options);
  });
  return true;
}
export const stopEffect = () => running?.finish();
