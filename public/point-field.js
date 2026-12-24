// Draws a picture out of tens of thousands of moving points. The graphics chip
// works out a spring, some drag and the visitor's push for every point (WebGL 2
// transform feedback); this file only feeds it and decides when it may run.
//
// The page supplies the shapes and a still picture for each. The still stays in
// place when motion is off, the graphics chip is unavailable or only emulated,
// data saving is on, or the context is lost. data-state="live" marks the switch.

const TAU = Math.PI * 2;
const ATTRIBUTES = ['aPos', 'aVel', 'aFrom', 'aTo', 'aC0', 'aC1'];
const STRIDE = 1500;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// The same name always gives the same points, so a still matches its shape.
export function seeded(name) {
  let state = 2166136261;
  for (const letter of name)
    state = Math.imul(state ^ letter.codePointAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shapeTools(random) {
  const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  return {
    TAU,
    random,
    mix,
    // A random point on a sphere; also its outward direction.
    ball: () => {
      const y = random() * 2 - 1;
      const angle = random() * TAU;
      const radius = Math.sqrt(1 - y * y);
      return [radius * Math.cos(angle), y, radius * Math.sin(angle)];
    },
    // Light from the upper left, in front.
    lit: (color, normal) =>
      mix(
        color,
        [0, 0, 0],
        Math.max(
          0,
          0.5 - 0.5 * (normal[0] * -0.45 + normal[1] * 0.75 + normal[2] * 0.5),
        ) * 0.75,
      ),
  };
}

// Fills positions and colours for one shape, from `start` up to `end`.
export function samplePoints(shape, tools, target, start, end) {
  for (let i = start; i < end; i++)
    shape(
      (x, y, z, color) => {
        target.positions[i * 3] = x;
        target.positions[i * 3 + 1] = y;
        target.positions[i * 3 + 2] = z;
        const shade = 230 + tools.random() * 50;
        for (let c = 0; c < 3; c++)
          target.colors[i * 4 + c] = clamp(color[c] * shade, 0, 255);
        // The last byte is this point's own random number for the shaders.
        target.colors[i * 4 + 3] = tools.random() * 255;
      },
      tools.random(),
      tools,
    );
}

// How far a scroll through equal chapters has come: 0 at the first shape.
export function chapterProgress(boxes, middle) {
  let progress = 0;
  boxes.forEach(({ top, height }, index) => {
    if (top <= middle && height > 0)
      progress = index + Math.min(1, (middle - top) / height);
  });
  return clamp(progress - 0.5, 0, Math.max(0, boxes.length - 1));
}

const SIMULATE = `#version 300 es
precision highp float;
in vec3 aPos, aVel, aFrom, aTo;
in vec4 aC0;
uniform float uDt, uMix, uTime, uYaw, uPitch, uBurst;
uniform vec3 uPointer;
uniform vec2 uPush;
out vec3 vPos, vVel;
void main() {
  float s = aC0.a, t = smoothstep(s * .45, s * .45 + .55, uMix);
  vec3 g = mix(aFrom, aTo, t);
  float cy = cos(uYaw), sy = sin(uYaw), cx = cos(uPitch), sx = sin(uPitch);
  g = vec3(cy * g.x + sy * g.z, g.y, -sy * g.x + cy * g.z);
  g = vec3(g.x, cx * g.y - sx * g.z, sx * g.y + cx * g.z);
  g += sin(t * 3.14159) * .55 * vec3(
    sin(aPos.y * 2.3 + uTime + s * 6.),
    cos(aPos.x * 2.1 + uTime * .8 + s * 9.),
    sin(aPos.x * 1.7 + s * 6.));
  vec3 f = (g - aPos) * mix(46., 20., s) - aVel * mix(9., 6.5, s);
  vec2 d = aPos.xy - uPointer.xy;
  float near = exp(-dot(d, d) * 9.) * uPointer.z;
  f.xy += near * (normalize(d + .0001) * 38. + uPush * 5.);
  f.z += near * 30. * (s - .3);
  f += normalize(aPos + .001) * uBurst * (60. + 160. * s);
  vVel = aVel + f * uDt;
  vPos = aPos + vVel * uDt;
}`;
const DRAW = `#version 300 es
precision highp float;
in vec3 aPos;
in vec4 aC0, aC1;
uniform float uMix, uSize, uAspect, uZoom;
uniform vec2 uShift;
out vec3 vColor;
void main() {
  float s = aC0.a, t = smoothstep(s * .45, s * .45 + .55, uMix);
  float w = max(4.6 - aPos.z, .2);
  vec2 p = aPos.xy * uZoom * 2.3 / w;
  p.x /= uAspect;
  gl_Position = vec4(p + uShift, clamp(w / 10., 0., 1.) * 2. - 1., 1.);
  gl_PointSize = uSize * uZoom * (.75 + s * .6) * 4.6 / w;
  vColor = mix(aC0.rgb, aC1.rgb, t) * mix(.3, 1.12, smoothstep(-1.2, .9, aPos.z));
}`;
const DOT = `#version 300 es
precision mediump float;
in vec3 vColor;
out vec4 color;
void main() {
  vec2 p = gl_PointCoord - .5;
  if (dot(p, p) > .25) discard;
  color = vec4(vColor, 1.);
}`;
const NOTHING = `#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(0.); }`;

function program(gl, vertex, fragment, outputs) {
  const linked = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(linked, shader);
  }
  if (outputs)
    gl.transformFeedbackVaryings(linked, outputs, gl.SEPARATE_ATTRIBS);
  ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(linked, i, name));
  gl.linkProgram(linked);
  if (!gl.getProgramParameter(linked, gl.LINK_STATUS))
    throw new Error('Point field programs did not link');
  const found = new Map();
  return {
    linked,
    at: (name) => {
      if (!found.has(name))
        found.set(name, gl.getUniformLocation(linked, name));
      return found.get(name);
    },
  };
}

// Slower devices get fewer points instead of a slower picture, but only while
// that helps: a phone saving power holds every page to 30 frames a second.
export function fewerPoints(rate, reducedAt) {
  return rate < 38 && rate > reducedAt * 1.1;
}

const restingYaw = (time) => Math.sin(time * 0.55 - 0.47) * 0.55 - 0.1;
const RESTING_PITCH = -0.16;

function createField(canvas, gl, config, shapes, onFrame) {
  const names = config.shapes;
  const narrow = () => innerWidth <= config.breakpoint;
  const total = narrow() ? 30000 : 50000;
  const simulate = program(gl, SIMULATE, NOTHING, ['vPos', 'vVel']);
  const draw = program(gl, DRAW, DOT);
  const buffer = (data, use = gl.STATIC_DRAW) => {
    const made = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, made);
    gl.bufferData(gl.ARRAY_BUFFER, data, use);
    return made;
  };
  const feedback = gl.createTransformFeedback();
  const targets = [];
  let stopped = false;
  let state;
  let side = 0;
  let count = total;
  let time = 0;
  let yaw = restingYaw(0);
  let pitch = RESTING_PITCH;
  let spin = 0;
  let burst = 0;
  let moves = 0;
  let rate = 0;
  let reducedAt = 0;
  let last = 0;
  let frames = 0;
  let since = 0;
  let frame = 0;
  let wanted = false;
  let pair = null;
  let blend = 1;
  let progress = 0;
  let view = { x: 0, y: 0, zoom: 1 };
  const pointer = { x: 9, y: 9, vx: 0, vy: 0, on: 0, wanted: 0 };

  const place = () => {
    const [x, y, zoom, span] = narrow() ? config.narrow : config.wide;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    view = { x, y, zoom: Math.min(zoom, (span * aspect) / 0.72) };
  };
  // Shapes are worked out a little at a time so the page never stops
  // answering. The first one is enough to start.
  const build = async () => {
    for (const [index, name] of names.entries()) {
      const tools = shapeTools(seeded(name));
      const target = {
        positions: new Float32Array(total * 3),
        colors: new Uint8Array(total * 4),
      };
      for (let start = 0; start < total; start += STRIDE) {
        samplePoints(
          shapes[name],
          tools,
          target,
          start,
          Math.min(total, start + STRIDE),
        );
        await new Promise((resolve) => setTimeout(resolve));
        if (stopped) return;
      }
      targets[index] = {
        positions: buffer(target.positions),
        colors: buffer(target.colors),
      };
      if (index === 0) {
        // Begin exactly where the still picture is, then come alive.
        const start = new Float32Array(total * 3);
        const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
        const [cx, sx] = [Math.cos(pitch), Math.sin(pitch)];
        for (let i = 0; i < total * 3; i += 3) {
          const [x, y, z] = target.positions.subarray(i, i + 3);
          const turned = -sy * x + cy * z;
          start[i] = cy * x + sy * z;
          start[i + 1] = cx * y - sx * turned;
          start[i + 2] = sx * y + cx * turned;
        }
        state = [0, 1].map(() => ({
          positions: buffer(start, gl.DYNAMIC_COPY),
          velocities: buffer(new Float32Array(total * 3), gl.DYNAMIC_COPY),
        }));
        burst = 0.35;
        run();
      }
    }
  };
  const attribute = (index, source, size, bytes = false) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, source);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(
      index,
      size,
      bytes ? gl.UNSIGNED_BYTE : gl.FLOAT,
      bytes,
      0,
      0,
    );
  };
  const bind = () => {
    const from = pair ? pair[0] : Math.floor(progress);
    const to = pair ? pair[1] : Math.min(names.length - 1, from + 1);
    // Hold each shape while its chapter is being read; change in between.
    const mix = pair ? blend : clamp((progress - from - 0.22) / 0.56, 0, 1);
    const a = targets[from] ?? targets[0];
    const b = targets[to] ?? a;
    const now = state[side];
    attribute(0, now.positions, 3);
    attribute(1, now.velocities, 3);
    attribute(2, a.positions, 3);
    attribute(3, b.positions, 3);
    attribute(4, a.colors, 4, true);
    attribute(5, b.colors, 4, true);
    return mix;
  };
  const step = (seconds) => {
    time += seconds;
    blend = Math.min(1, blend + seconds / 1.1);
    pointer.on += (pointer.wanted - pointer.on) * Math.min(1, seconds * 10);
    pointer.vx *= 0.86;
    pointer.vy *= 0.86;
    // Sway around the front, and come back to it after a throw.
    const front = restingYaw(time);
    const away = Math.atan2(Math.sin(front - yaw), Math.cos(front - yaw));
    yaw += spin * seconds;
    if (Math.abs(spin) < 1.2) yaw += away * Math.min(1, seconds * 1.6);
    spin -= spin * seconds * 0.9;
    pitch += (RESTING_PITCH - pitch) * seconds * 0.5;
    const mix = bind();
    gl.useProgram(simulate.linked);
    gl.uniform1f(simulate.at('uDt'), seconds);
    gl.uniform1f(simulate.at('uMix'), mix);
    gl.uniform1f(simulate.at('uTime'), time);
    gl.uniform1f(simulate.at('uYaw'), yaw);
    gl.uniform1f(simulate.at('uPitch'), pitch);
    gl.uniform1f(simulate.at('uBurst'), burst);
    gl.uniform3f(simulate.at('uPointer'), pointer.x, pointer.y, pointer.on);
    gl.uniform2f(
      simulate.at('uPush'),
      clamp(pointer.vx, -14, 14),
      clamp(pointer.vy, -14, 14),
    );
    burst = 0;
    const next = state[1 - side];
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, next.positions);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, next.velocities);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    side = 1 - side;
    moves += count;
  };
  const paint = () => {
    const density = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      place();
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const mix = bind();
    gl.useProgram(draw.linked);
    gl.uniform1f(draw.at('uMix'), mix);
    // Fewer points are drawn larger, so the picture stays filled in.
    gl.uniform1f(
      draw.at('uSize'),
      (height / 1000) * 5.2 * Math.sqrt(50000 / count),
    );
    gl.uniform1f(draw.at('uAspect'), width / Math.max(1, height));
    gl.uniform1f(draw.at('uZoom'), view.zoom);
    gl.uniform2f(draw.at('uShift'), view.x, view.y);
    gl.drawArrays(gl.POINTS, 0, count);
  };
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    step(last ? Math.min(0.033, (now - last) / 1000) : 1 / 60);
    paint();
    if (!last) since = now;
    last = now;
    frames++;
    if (now - since > 1000) {
      rate = Math.round((frames * 1000) / (now - since));
      frames = 0;
      since = now;
      if (targets.length === names.length && fewerPoints(rate, reducedAt)) {
        reducedAt = rate;
        count = Math.max(8000, Math.round(count * 0.7));
      }
    }
    onFrame({ count, rate, moves });
  };
  const run = () => {
    if (!wanted || !state || frame || stopped) return;
    last = 0;
    frames = 0;
    frame = requestAnimationFrame(tick);
  };
  place();
  void build();
  return {
    play: (on) => {
      wanted = on;
      if (on) return run();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    scrollTo: (value) => {
      progress = clamp(value, 0, names.length - 1.0001);
    },
    show: (name) => {
      const index = names.indexOf(name);
      const current = pair ? pair[1] : 0;
      if (index < 0 || index === current) return;
      pair = [current, index];
      blend = 0;
    },
    burst: () => {
      burst = 1;
    },
    turn: (dx, dy) => {
      spin = clamp(dx * 0.03, -7, 7);
      yaw += dx * 0.006;
      pitch = clamp(pitch + dy * 0.004, -0.9, 0.6);
    },
    point: (x, y, on) => {
      const box = canvas.getBoundingClientRect();
      const aspect = box.width / box.height;
      const nextX =
        ((((x - box.left) / box.width) * 2 - 1 - view.x) * aspect * 2) /
        view.zoom;
      const nextY =
        ((1 - ((y - box.top) / box.height) * 2 - view.y) * 2) / view.zoom;
      if (pointer.wanted && on) {
        pointer.vx = (nextX - pointer.x) * 20;
        pointer.vy = (nextY - pointer.y) * 20;
      }
      pointer.x = nextX;
      pointer.y = nextY;
      pointer.wanted = on ? 1 : 0;
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}

// Software drawing would spend the page's own time instead of the chip's.
export function emulated(renderer) {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(
    renderer ?? '',
  );
}
function graphicsChip(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    failIfMajorPerformanceCaveat: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const details = gl.getExtension('WEBGL_debug_renderer_info');
  const name = gl.getParameter(
    details ? details.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
  );
  if (!emulated(String(name))) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return null;
}

const compact = () =>
  new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  });

function mount(canvas, config, shapes) {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const on = (target, type, listener, options) =>
    target?.addEventListener(type, listener, { signal, ...options });
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = canvas.parentElement;
  const track = config.track && document.querySelector(config.track);
  const form = config.follow && document.querySelector(config.follow.form);
  const statistics = document.querySelectorAll('[data-point-stat]');
  const short = compact();
  let field;
  let gl;
  let visible = false;
  let failed = false;
  let written = 0;

  // The site's own motion setting wins over the device's in both directions.
  const allowed = () => {
    const saved = root.getAttribute(config.motion.attribute);
    return (
      saved === 'on' ||
      (saved !== 'off' && !reduced.matches && !navigator.connection?.saveData)
    );
  };
  const report = ({ count, rate, moves }) => {
    canvas.dataset.state = 'live';
    const now = performance.now();
    if (now - written < 400) return;
    written = now;
    const text = {
      points: count.toLocaleString('en-US'),
      rate: rate ? String(rate) : '…',
      moves: short.format(moves),
    };
    for (const element of statistics)
      element.textContent = text[element.dataset.pointStat] ?? '';
  };
  const chosen = () => {
    const value = form && new FormData(form).get(config.follow.name);
    if (value) field?.show(config.follow.shapes[value]);
  };
  const follow = () => {
    if (track)
      field?.scrollTo(
        chapterProgress(
          [...track.children].map((child) => child.getBoundingClientRect()),
          innerHeight / 2,
        ),
      );
  };
  const rest = () => {
    field?.stop();
    field = undefined;
    delete canvas.dataset.state;
  };
  // Chrome paints a white box with a sad face over a canvas that lost its chip,
  // so an unused copy takes its place and keeps the background.
  const giveUp = () => {
    failed = true;
    rest();
    canvas.replaceWith(canvas.cloneNode());
  };
  const update = () => {
    if (failed || signal.aborted) return;
    if (!allowed()) return rest();
    if (!field) {
      if (!visible || document.hidden) return;
      gl ??= graphicsChip(canvas);
      try {
        if (!gl) throw new Error('No graphics chip available');
        field = createField(canvas, gl, config, shapes, report);
      } catch {
        return giveUp();
      }
      follow();
      chosen();
    }
    field.play(visible && !document.hidden);
  };

  const observer = new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    update();
  });
  // Text and pictures come first.
  const begin = () => {
    const wait = setTimeout(() => observer.observe(canvas), 200);
    signal.addEventListener('abort', () => clearTimeout(wait));
  };
  if (document.readyState === 'complete') begin();
  else on(window, 'load', begin, { once: true });

  on(document, 'visibilitychange', update);
  on(document, config.motion.event, update);
  on(reduced, 'change', update);
  on(window, 'scroll', follow, { passive: true });
  on(window, 'resize', follow);
  on(canvas, 'webglcontextlost', giveUp);

  let drag;
  const release = () => {
    drag = undefined;
    field?.point(0, 0, false);
  };
  on(canvas, 'pointerdown', (event) => {
    drag = [event.clientX, event.clientY];
  });
  on(window, 'pointerup', release);
  on(window, 'pointercancel', release);
  on(stage, 'pointerleave', release);
  on(stage, 'pointermove', ({ clientX, clientY, pointerType }) => {
    if (drag) {
      field?.turn(clientX - drag[0], clientY - drag[1]);
      drag = [clientX, clientY];
    }
    field?.point(clientX, clientY, !drag || pointerType !== 'mouse');
  });
  for (const button of document.querySelectorAll('[data-point-burst]'))
    on(button, 'click', () => field?.burst());
  on(form, 'change', chosen);
  on(form, 'submit', () => {
    // Only once the form's own checks have accepted the message.
    const sent = setTimeout(() => {
      if (!form.querySelector('[type="submit"]')?.disabled) return;
      field?.burst();
      field?.show(config.shapes[0]);
    });
    signal.addEventListener('abort', () => clearTimeout(sent));
  });

  return () => {
    lifecycle.abort();
    observer.disconnect();
    rest();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

export function bindPointField(shapes) {
  let cleanup;
  const initialize = () => {
    cleanup?.();
    cleanup = undefined;
    const canvas = document.querySelector('canvas[data-point-field]');
    if (!canvas) return;
    let config;
    try {
      config = JSON.parse(canvas.dataset.pointField);
    } catch {
      return;
    }
    if (
      !Array.isArray(config?.shapes) ||
      config.shapes.length < 2 ||
      !config.shapes.every((name) => Object.hasOwn(shapes, name)) ||
      ![config.wide, config.narrow].every(
        (view) => Array.isArray(view) && view.length === 4,
      ) ||
      !(config.breakpoint >= 0) ||
      !config.motion?.attribute ||
      !config.motion.event
    )
      return;
    cleanup = mount(canvas, config, shapes);
  };
  document.addEventListener('astro:before-swap', () => {
    cleanup?.();
    cleanup = undefined;
  });
  document.addEventListener('astro:page-load', initialize);
  initialize();
}
