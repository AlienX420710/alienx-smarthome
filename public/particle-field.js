(() => {
  // Fills configured containers with decorative falling particles. The page
  // supplies the particle artwork (SVG symbols), the styles and animations,
  // and a dated theme list; this engine only picks today's theme in the
  // configured time zone and places the particles with CSS variables. Motion
  // preferences are handled by the page's CSS.
  let config;
  try {
    config = JSON.parse(document.currentScript?.dataset.particles || 'null');
  } catch {
    return;
  }
  const words = /^[a-z][\w-]*$/i;
  if (
    !config ||
    typeof config.selector !== 'string' ||
    !words.test(config.particleClass || '') ||
    !(config.perContainer >= 1 && config.perContainer <= 40) ||
    !config.fallback ||
    !Array.isArray(config.themes)
  )
    return;
  const valid = (theme) =>
    theme &&
    words.test(theme.name || '') &&
    Array.isArray(theme.symbols) &&
    theme.symbols.length > 0 &&
    theme.symbols.every((s) => words.test(s)) &&
    Array.isArray(theme.colors) &&
    theme.colors.length > 0 &&
    theme.colors.every(
      (c) => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c),
    );
  if (!valid(config.fallback) || !config.themes.every(valid)) return;

  const bound = (window.__particleFieldBound ??= new Set());
  if (bound.has(config.selector)) return;
  bound.add(config.selector);

  // Today's month, day and year where the site's customers are.
  const today = () => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: config.timeZone || 'UTC',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }).formatToParts(new Date());
      const part = (type) => Number(parts.find((p) => p.type === type)?.value);
      return { year: part('year'), month: part('month'), day: part('day') };
    } catch {
      const now = new Date();
      return {
        year: now.getUTCFullYear(),
        month: now.getUTCMonth() + 1,
        day: now.getUTCDate(),
      };
    }
  };
  const ordinal = (year, month, day) => Date.UTC(year, month - 1, day);
  const monthDay = (text) => {
    const match = /^(\d{2})-(\d{2})$/.exec(text || '');
    return match ? [Number(match[1]), Number(match[2])] : null;
  };
  // A theme is a fixed range ("12-01" to "12-31") or the days leading up to
  // the nth weekday of a month (Thanksgiving: 4th Thursday of November).
  const active = (theme, date) => {
    const now = ordinal(date.year, date.month, date.day);
    if (theme.nth) {
      const { month, weekday, n } = theme.nth;
      const first = new Date(ordinal(date.year, month, 1)).getUTCDay();
      const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
      const end = ordinal(date.year, month, day);
      const start = end - (theme.daysBefore || 0) * 86_400_000;
      return now >= start && now <= end;
    }
    const from = monthDay(theme.from);
    const to = monthDay(theme.to);
    if (!from || !to) return false;
    const start = ordinal(date.year, from[0], from[1]);
    const end = ordinal(date.year, to[0], to[1]);
    return start <= end
      ? now >= start && now <= end
      : now >= start || now <= end;
  };
  const date = today();
  const theme = config.themes.find((t) => active(t, date)) || config.fallback;

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (min, max) => min + Math.random() * (max - min);
  const size = config.size || [6, 14];
  const duration = config.duration || [6, 12];
  const svg = 'http://www.w3.org/2000/svg';

  const fill = () => {
    for (const container of document.querySelectorAll(config.selector)) {
      if (container.dataset.particleTheme) continue;
      container.dataset.particleTheme = theme.name;
      for (let i = 0; i < config.perContainer; i++) {
        const particle = document.createElement('span');
        particle.className = config.particleClass;
        particle.setAttribute('aria-hidden', 'true');
        const seconds = between(duration[0], duration[1]);
        const vars = {
          '--particle-x': `${between(0, 100).toFixed(1)}%`,
          // Where it rests when the page asks for no motion.
          '--particle-y': `${between(4, 88).toFixed(1)}%`,
          '--particle-size': `${between(size[0], size[1]).toFixed(1)}px`,
          '--particle-duration': `${seconds.toFixed(2)}s`,
          // Negative delays start each particle part-way down, so the field
          // is already full on the first frame.
          '--particle-delay': `${(-between(0, seconds)).toFixed(2)}s`,
          '--particle-drift': `${between(-18, 18).toFixed(1)}px`,
          '--particle-spin': `${Math.round(between(-360, 360))}deg`,
          '--particle-color': pick(theme.colors),
        };
        for (const [name, value] of Object.entries(vars))
          particle.style.setProperty(name, value);
        const art = document.createElementNS(svg, 'svg');
        art.setAttribute('focusable', 'false');
        const use = document.createElementNS(svg, 'use');
        use.setAttribute('href', `#${pick(theme.symbols)}`);
        art.append(use);
        particle.append(art);
        container.append(particle);
      }
    }
  };

  fill();
  document.addEventListener('astro:page-load', fill);
})();
