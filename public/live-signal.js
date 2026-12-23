// Measures real replies from this origin in the visitor's own browser. Nothing is
// stored or sent anywhere.
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

// Cloudflare ends each request ID with the airport code of the answering location.
export function edgeLocation(requestId) {
  return /^[0-9a-f]+-([A-Z]{3})$/.exec(requestId ?? '')?.[1] ?? null;
}

let cleanup;
export function initializeLiveSignal() {
  cleanup?.();
  cleanup = undefined;
  const root = document.querySelector('[data-live-signal]');
  if (!root) return;
  let config;
  try {
    config = JSON.parse(root.dataset.liveSignal);
  } catch {
    return;
  }
  if (!config?.endpoint || !(config.interval >= 1000) || !(config.limit > 0))
    return;
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const find = (name) => root.querySelector(`[data-live-${name}]`);
  const write = (name, text) => {
    const element = find(name);
    if (element) element.textContent = text;
  };
  const bars = find('bars');
  const samples = [];
  let sent = 0;
  let measuring = false;
  let timer;
  const draw = () => {
    if (!bars) return;
    const recent = samples.slice(-config.bars);
    // Scale to a typical reply, so one slow answer cannot flatten the rest.
    const replies = recent.flatMap(({ ms }) => (ms === null ? [] : [ms]));
    const top = Math.max(config.scale, 2.5 * (median(replies) ?? 0));
    while (bars.childElementCount < recent.length)
      bars.append(document.createElement('i'));
    recent.forEach(({ ms }, index) => {
      const bar = bars.children[index];
      bar.dataset.reply = ms === null ? 'missed' : 'answered';
      bar.style.setProperty(
        '--level',
        String(ms === null ? 1 : Math.min(1, Math.max(0.06, ms / top))),
      );
    });
  };
  const measure = async () => {
    window.clearTimeout(timer);
    if (measuring || signal.aborted || document.hidden) return;
    measuring = true;
    sent++;
    let ms = null;
    try {
      const started = performance.now();
      const response = await fetch(config.endpoint, {
        cache: 'no-store',
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      });
      const elapsed = performance.now() - started;
      if (!response.ok) throw new Error('No answer');
      const value = (await response.json())?.[config.revisionKey];
      ms = elapsed;
      const place = edgeLocation(response.headers.get('cf-ray'));
      write('place', config.places[place] ?? place ?? config.unknown);
      const protocol = performance
        .getEntriesByName(response.url, 'resource')
        .at(-1)?.nextHopProtocol;
      if (config.protocols[protocol])
        write('connection', config.protocols[protocol]);
      const link = find('revision');
      if (link && /^[0-9a-f]{40}$/.test(value)) {
        link.textContent = value.slice(0, 7);
        link.setAttribute('href', config.revisionUrl + value);
      }
    } catch {
      if (signal.aborted) return;
    }
    samples.push({ ms });
    measuring = false;
    const answered = samples.flatMap((sample) =>
      sample.ms === null ? [] : [sample.ms],
    );
    const typical = median(answered);
    root.dataset.reply = ms === null ? 'missed' : 'answered';
    write('latest', ms === null ? config.missed : `${Math.round(ms)} ms`);
    write('typical', typical === null ? '—' : `${Math.round(typical)} ms`);
    write('count', `${answered.length} of ${samples.length}`);
    draw();
    if (sent < config.limit)
      timer = window.setTimeout(measure, config.interval);
  };
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) window.clearTimeout(timer);
      else if (sent < config.limit) void measure();
    },
    { signal },
  );
  cleanup = () => {
    lifecycle.abort();
    window.clearTimeout(timer);
  };
  void measure();
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-swap', () => cleanup?.());
  document.addEventListener('astro:page-load', initializeLiveSignal);
  window.addEventListener('pagehide', () => cleanup?.());
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) initializeLiveSignal();
  });
  initializeLiveSignal();
}
