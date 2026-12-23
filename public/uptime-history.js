// Draws recorded daily uptime. A day without checks stays empty: it is never
// counted as up or down.
const count = (value) => Number.isInteger(value) && value >= 0;

// Rounds down, so any missed check keeps the figure below 100%.
export function percentage(answered, checks) {
  if (!checks) return null;
  return `${Math.floor((answered * 10000) / checks) / 100}%`;
}

export function uptimeDays(payload, length) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(payload?.today) ||
    !Array.isArray(payload.days)
  )
    throw new Error('Unexpected uptime history');
  const recorded = new Map();
  for (const { day, checks, answered } of payload.days) {
    if (!count(checks) || !count(answered) || answered > checks)
      throw new Error('Unexpected uptime history');
    recorded.set(day, { checks, answered });
  }
  return Array.from({ length }, (_, index) => {
    const date = new Date(`${payload.today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (length - 1 - index));
    const day = date.toISOString().slice(0, 10);
    const { checks, answered } = recorded.get(day) ?? {
      checks: 0,
      answered: 0,
    };
    const state = !checks
      ? 'unchecked'
      : answered === checks
        ? 'answered'
        : 'missed';
    return { day, checks, answered, state };
  });
}

const dayName = (day) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${day}T00:00:00Z`));

let lifecycle;
export async function initializeUptimeHistory() {
  lifecycle?.abort();
  const root = document.querySelector('[data-uptime-history]');
  if (!root) return;
  let config;
  try {
    config = JSON.parse(root.dataset.uptimeHistory);
  } catch {
    return;
  }
  lifecycle = new AbortController();
  const { signal } = lifecycle;
  const find = (name) => root.querySelector(`[data-uptime-${name}]`);
  const write = (name, text) => {
    const element = find(name);
    if (element) element.textContent = text;
  };
  const bars = find('bars');
  try {
    const response = await fetch(config.endpoint, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) throw new Error('No history');
    const payload = await response.json();
    const days = uptimeDays(payload, bars.childElementCount);
    const checks = days.reduce((sum, day) => sum + day.checks, 0);
    const answered = days.reduce((sum, day) => sum + day.answered, 0);
    days.forEach(({ day, state, ...totals }, index) => {
      const bar = bars.children[index];
      bar.dataset.day = state;
      bar.title = totals.checks
        ? `${dayName(day)}: ${totals.answered.toLocaleString('en-US')} of ${totals.checks.toLocaleString('en-US')} checks answered`
        : `${dayName(day)}: not checked`;
    });
    const missed = days.filter(({ state }) => state === 'missed').reverse();
    root.dataset.history = missed.length ? 'missed' : 'answered';
    write('percent', percentage(answered, checks) ?? config.empty);
    write('checks', checks.toLocaleString('en-US'));
    write('missed', (checks - answered).toLocaleString('en-US'));
    write(
      'last',
      payload.lastCheckAt
        ? new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }).format(payload.lastCheckAt)
        : config.empty,
    );
    write(
      'summary',
      !checks
        ? config.noChecks
        : missed.length
          ? `${config.missedDays} ${missed
              .slice(0, 5)
              .map(
                (day) =>
                  `${dayName(day.day)} (${day.checks - day.answered} of ${day.checks})`,
              )
              .join(', ')}.`
          : config.noMisses,
    );
  } catch {
    if (signal.aborted) return;
    root.dataset.history = 'unavailable';
    write('percent', config.empty);
    write('summary', config.unavailable);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('astro:before-swap', () => lifecycle?.abort());
  document.addEventListener('astro:page-load', initializeUptimeHistory);
  if (document.readyState !== 'loading') void initializeUptimeHistory();
}
