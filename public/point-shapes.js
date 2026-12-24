// AlienX's pictures for the shared point field. Each shape answers one question:
// where does the next point go, and what color is it? `u` runs from 0 to 1 and
// picks the part. The globe's arcs are decoration, not a network map.
import { bindPointField } from './point-field.js';

const hex = (color) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
const C = Object.fromEntries(
  Object.entries({
    green: '#39ff5a',
    deep: '#16a34a',
    ice: '#dfe6f5',
    steel: '#7f8bb0',
    dark: '#2b3558',
    indigo: '#8c9dff',
    night: '#0b1230',
    tan: '#e8b878',
    toast: '#a8662c',
    foil: '#cfd8ea',
    egg: '#ffd84a',
    salsa: '#ff5a3c',
    leaf: '#5fd35f',
    wall: '#4a5da6',
    roof: '#c9d4ff',
    lamp: '#ffc46b',
    pink: '#ff7ad9',
    violet: '#a24bff',
    sea: '#2b6cff',
    skin: '#8dff9e',
  }).map(([name, color]) => [name, hex(color)]),
);

export const shapes = {
  saucer(put, u, { random, ball, mix, lit, TAU }) {
    if (u < 0.2) {
      const n = ball();
      n[1] = Math.abs(n[1]);
      return put(
        n[0] * 0.5,
        0.16 + n[1] * 0.52,
        n[2] * 0.5,
        mix(lit(C.indigo, n), C.ice, 0.25),
      );
    }
    if (u < 0.3) {
      const n = ball(),
        eye =
          Math.hypot(Math.abs(n[0]) - 0.42, (n[1] + 0.05) * 1.3) < 0.36 &&
          n[2] > 0.1;
      return put(
        n[0] * 0.23,
        0.42 + n[1] * 0.25,
        n[2] * 0.21,
        eye ? C.night : lit(C.skin, n),
      );
    }
    if (u < 0.72) {
      const n = ball(),
        rim = 1 - Math.abs(n[1]);
      return put(
        n[0] * 1.38,
        n[1] * 0.25,
        n[2] * 1.38,
        mix(lit(C.steel, n), C.ice, rim > 0.93 ? 0.7 : 0.15),
      );
    }
    if (u < 0.8) {
      const a = (Math.floor(random() * 14) / 14) * TAU,
        n = ball();
      return put(
        Math.cos(a) * 1.13 + n[0] * 0.075,
        -0.1 + n[1] * 0.075,
        Math.sin(a) * 1.13 + n[2] * 0.075,
        C.green,
      );
    }
    const d = Math.sqrt(random()),
      a = random() * TAU,
      r = (0.32 + d * 0.62) * Math.sqrt(random());
    return put(
      Math.cos(a) * r,
      -0.24 - d * 1.35,
      Math.sin(a) * r,
      mix(C.green, C.night, 0.35 + d * 0.5),
    );
  },
  bubbles(put, u, { random, ball, mix }) {
    const list = [
      [0, 0.1, 0, 0.82],
      [-1.05, 0.55, 0.1, 0.36],
      [0.98, 0.72, -0.2, 0.42],
      [1.12, -0.5, 0.2, 0.3],
      [-0.95, -0.62, 0.1, 0.44],
      [0.25, 1.22, 0.1, 0.22],
      [0.1, -1.12, 0.2, 0.2],
      [-0.35, 1.18, -0.2, 0.14],
    ];
    if (u > 0.93) {
      const [x, y] = [
        [-0.36, 0.42],
        [1.42, 0.25],
        [-1.3, 0.05],
        [0.62, -1.02],
      ][Math.floor(random() * 4)];
      const arm = random() < 0.5,
        s = (random() * 2 - 1) * 0.24,
        w = (random() * 2 - 1) * 0.035 * (1 - Math.abs(s) / 0.24);
      return put(x + (arm ? s : w), y + (arm ? w : s), 0.72, [1, 1, 1]);
    }
    let pick = random() * 3.1,
      b = list[0];
    for (const one of list) {
      pick -= one[3] ** 1.4 * 1.05;
      if (pick < 0) {
        b = one;
        break;
      }
    }
    const n = ball(),
      edge = 1 - Math.abs(n[2]),
      wave = 0.5 + 0.5 * Math.sin(n[1] * 4 + n[0] * 3);
    const shine = Math.hypot(n[0] + 0.45, n[1] - 0.5) < 0.24 && n[2] > 0;
    return put(
      b[0] + n[0] * b[3],
      b[1] + n[1] * b[3],
      b[2] + n[2] * b[3],
      shine
        ? [1, 1, 1]
        : mix(mix(C.pink, C.violet, wave), C.sea, edge < 0.4 ? 0.55 : 0.05),
    );
  },
  burrito(put, u, { random, mix, lit, TAU }) {
    const tilt = (x, y, z, c) =>
      put(x * 0.86 - y * 0.5, x * 0.5 + y * 0.86, z, c);
    const a = random() * TAU,
      n = [0, Math.cos(a), Math.sin(a)];
    if (u < 0.17) {
      const r = Math.sqrt(random()) * 0.52,
        c = [C.egg, C.egg, C.salsa, C.leaf, C.tan][Math.floor(random() * 5)];
      return tilt(
        1.18 + random() * 0.16,
        n[1] * r,
        n[2] * r,
        mix(c, [0, 0, 0], random() * 0.2),
      );
    }
    if (u < 0.58) {
      const x = 0.0 + random() * 1.24,
        r = 0.56 + 0.02 * Math.sin(x * 9 + a * 2);
      const spot =
        Math.sin(x * 11 + Math.sin(a * 3) * 2) * Math.cos(a * 4 + x * 3) > 0.55;
      return tilt(x, n[1] * r, n[2] * r, lit(spot ? C.toast : C.tan, n));
    }
    const x = -1.25 + random() * (1.32 + 0.09 * Math.sin(a * 7)),
      end = Math.min(1, (x + 1.25) / 0.28);
    const r =
      0.6 * Math.sqrt(1 - (1 - end) ** 2) + 0.018 * Math.sin(a * 15 + x * 22);
    return tilt(
      x,
      n[1] * r,
      n[2] * r,
      mix(lit(C.foil, n), [1, 1, 1], random() < 0.12 ? 0.7 : 0),
    );
  },
  house(put, u, { random, mix, TAU }) {
    const s = random() < 0.5 ? -1 : 1,
      W = 0.86,
      D = 0.72;
    if (u < 0.44) {
      const front = random() < 0.55,
        a = random() * 2 - 1,
        y = -0.92 + random() * 1.05;
      const window = front
        ? Math.abs(Math.abs(a * W) - 0.45) < 0.19 && Math.abs(y + 0.3) < 0.2
        : Math.abs(a) < 0.34 && Math.abs(y + 0.3) < 0.2;
      const door = front && s > 0 && Math.abs(a * W) < 0.15 && y < -0.35;
      const c = window
        ? C.lamp
        : door
          ? C.green
          : mix(C.wall, C.night, front ? 0.1 : 0.4);
      return front ? put(a * W, y, s * D, c) : put(s * W, y, a * D, c);
    }
    if (u < 0.56) {
      const y = random(),
        x = (random() * 2 - 1) * (1 - y);
      return put(x * W, 0.13 + y * 0.66, s * D, mix(C.wall, C.night, 0.05));
    }
    if (u < 0.8) {
      const t = random();
      return put(
        s * (1 - t) * 1.06,
        0.02 + t * 0.8,
        (random() * 2 - 1) * 0.86,
        mix(C.roof, C.wall, 0.15 + (Math.floor(t * 9) % 2) * 0.35),
      );
    }
    if (u < 0.92) {
      const ring = 1 + Math.floor(random() * 3),
        a = Math.PI * (0.22 + random() * 0.56),
        r = ring * 0.2;
      return put(
        Math.cos(a) * r,
        0.86 + Math.sin(a) * r,
        (random() - 0.5) * 0.05,
        mix(C.green, C.night, ring * 0.12),
      );
    }
    const r = 1.55 * Math.sqrt(random()),
      a = random() * TAU;
    return put(
      Math.cos(a) * r,
      -0.94,
      Math.sin(a) * r,
      mix(C.deep, C.night, 0.35 + r * 0.3),
    );
  },
  globe(put, u, { random, ball, mix, lit, TAU }) {
    if (u < 0.36) {
      const n = ball();
      return put(n[0], n[1], n[2], lit(mix(C.sea, C.night, 0.45), n));
    }
    if (u < 0.74) {
      const lat = random() < 0.5,
        k = Math.floor(random() * 12),
        a = random() * TAU;
      if (lat) {
        const p = -1.3 + (k / 11) * 2.6,
          r = Math.cos(p) * 1.012;
        return put(
          Math.cos(a) * r,
          Math.sin(p) * 1.012,
          Math.sin(a) * r,
          C.indigo,
        );
      }
      const m = (k / 12) * Math.PI;
      return put(
        Math.cos(a) * Math.cos(m) * 1.012,
        Math.sin(a) * 1.012,
        Math.cos(a) * Math.sin(m) * 1.012,
        C.indigo,
      );
    }
    const city = (i) => {
      const p = Math.sin(i * 12.9) * 0.95,
        a = i * 2.4;
      return [
        Math.cos(p) * Math.cos(a),
        Math.sin(p),
        Math.cos(p) * Math.sin(a),
      ];
    };
    const i = Math.floor(random() * 14),
      A = city(i),
      B = city(i + 5);
    if (u < 0.84) {
      const n = ball();
      return put(
        A[0] * 1.03 + n[0] * 0.045,
        A[1] * 1.03 + n[1] * 0.045,
        A[2] * 1.03 + n[2] * 0.045,
        C.green,
      );
    }
    const t = random(),
      m = A.map((v, j) => v + (B[j] - v) * t),
      l = Math.hypot(...m) || 1,
      h = (1.03 + Math.sin(t * Math.PI) * 0.34) / l;
    return put(m[0] * h, m[1] * h, m[2] * h, mix(C.green, C.ice, t * 0.6));
  },
  alien(put, u, { ball, mix, lit }) {
    const n = ball(),
      y = n[1],
      w = y > 0 ? 0.92 : 0.92 - y * y * 0.52;
    const ex = Math.abs(n[0]) - 0.45,
      ey = y + 0.06,
      c = 0.82,
      s = 0.57;
    const eye =
      n[2] > 0 &&
      ((ex * c + ey * s) / 0.38) ** 2 + ((-ex * s + ey * c) / 0.2) ** 2 < 1;
    const mouth =
      n[2] > 0 && Math.abs(y + 0.66) < 0.022 && Math.abs(n[0]) < 0.16;
    const glint = eye && Math.hypot(ex + 0.1, ey - 0.12) < 0.075;
    return put(
      n[0] * w * 1.02,
      y * 1.2,
      n[2] * w * 0.92,
      glint
        ? [1, 1, 1]
        : eye || mouth
          ? mix(C.night, C.indigo, 0.12)
          : mix(lit(C.skin, n), C.green, 0.25),
    );
  },
  browser(put, u, { random, ball, mix, lit, TAU }) {
    const W = 1.3,
      H = 0.88,
      x = random() * 2 - 1,
      y = random() * 2 - 1;
    if (u < 0.1)
      return random() < 0.5
        ? put(
            (random() < 0.5 ? -1 : 1) * W,
            y * H,
            (random() - 0.5) * 0.16,
            C.indigo,
          )
        : put(
            x * W,
            (random() < 0.5 ? -1 : 1) * H,
            (random() - 0.5) * 0.16,
            C.indigo,
          );
    if (u < 0.2)
      return put(
        x * W,
        0.74 + random() * 0.14,
        0.09,
        mix(C.steel, C.night, 0.35),
      );
    if (u < 0.24) {
      const i = Math.floor(random() * 3),
        r = Math.sqrt(random()) * 0.045,
        a = random() * TAU;
      return put(
        -1.16 + i * 0.13 + Math.cos(a) * r,
        0.81 + Math.sin(a) * r,
        0.13,
        [C.salsa, C.egg, C.green][i],
      );
    }
    if (u < 0.44) {
      const i = Math.floor(random() * 3);
      return put(
        -1.08 + random() * [1.0, 1.15, 0.7][i],
        0.5 - i * 0.2 + random() * 0.11,
        0.16,
        i === 1 ? C.green : [1, 1, 1],
      );
    }
    if (u < 0.5)
      return put(-1.08 + random() * 0.5, -0.2 + random() * 0.14, 0.18, C.green);
    if (u < 0.62) {
      const n = ball();
      return put(
        0.72 + n[0] * 0.3,
        0.25 + n[1] * 0.3,
        0.3 + n[2] * 0.3,
        lit(C.indigo, n),
      );
    }
    if (u < 0.8) {
      const i = Math.floor(random() * 3);
      return put(
        -1.08 + i * 0.75 + random() * 0.64,
        -0.72 + random() * 0.38,
        0.13,
        [C.pink, C.indigo, C.sea][i],
      );
    }
    return put(x * W, y * H, -0.04, mix(C.dark, C.night, 0.1));
  },
  phone(put, u, { random, mix }) {
    const W = 0.56,
      H = 1.16,
      x = random() * 2 - 1,
      y = random() * 2 - 1,
      z = (random() - 0.5) * 0.2;
    if (u < 0.24)
      return random() < 0.65
        ? put((random() < 0.5 ? -1 : 1) * W, y * H, z, C.ice)
        : put(x * W, (random() < 0.5 ? -1 : 1) * H, z, C.ice);
    if (u < 0.3) return put(x * 0.16, 1.0 + random() * 0.05, 0.13, C.night);
    if (u < 0.68) {
      const i = Math.floor(random() * 4);
      return put(
        x * 0.44,
        0.52 - i * 0.36 + random() * 0.26,
        0.16,
        i === 0 ? C.green : [C.indigo, C.pink, C.sea][i - 1],
      );
    }
    if (u < 0.74) return put(x * 0.44, -0.98 + random() * 0.16, 0.18, C.green);
    return put(
      x * W,
      y * H,
      random() < 0.5 ? 0.08 : -0.1,
      mix(C.dark, C.night, 0.1),
    );
  },
};

if (typeof document !== 'undefined') bindPointField(shapes);
