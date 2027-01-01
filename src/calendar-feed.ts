// Reads an iCloud calendar that its owner published by link. Only Apple's own
// published-calendar addresses are ever requested. Never retain event notes.
const MAX_BYTES = 2_000_000;
const MAX_EVENTS = 5000;
const DAY = 86_400_000;
const HOST = /^p\d{1,4}-(?:caldav|calendars?|calendarws)\.icloud\.com$/;
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const RULE_PARTS = new Set([
  'FREQ',
  'INTERVAL',
  'COUNT',
  'UNTIL',
  'BYDAY',
  'BYMONTHDAY',
  'BYMONTH',
  'BYSETPOS',
  'WKST',
]);

export type FeedEvent = {
  on: string;
  time: string;
  minutes: number;
  title: string;
  place: string;
  /** Available only when the caller opts in and identifies one clear amount. */
  amountCents?: number;
};
export type Feed = {
  events: FeedEvent[];
  /** All-day or very long events, which have no place in a day's plan. */
  skipped: number;
  /** Repeats too unusual to follow; only their first time is listed. */
  unclear: number;
};

export function feedAddress(link: string): string | null {
  try {
    const url = new URL(link.trim().replace(/^webcals?:/i, 'https:'));
    return url.protocol === 'https:' &&
      HOST.test(url.hostname) &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^\/published\/\d+\/[^/]+/.test(url.pathname)
      ? `${url.origin}${url.pathname}`
      : null;
  } catch {
    return null;
  }
}

/** The calendar's text, or null when it can't be read. Never logs the link. */
export async function readFeed(link: string): Promise<string | null> {
  try {
    let address = feedAddress(link);
    const signal = AbortSignal.timeout(5000);
    for (let hop = 0; address && hop < 3; hop += 1) {
      const response: Response = await fetch(address, {
        headers: { Accept: 'text/calendar' },
        redirect: 'manual',
        signal,
      });
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        const next = response.headers.get('location');
        address = next && feedAddress(new URL(next, address).href);
        continue;
      }
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        return null;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      let text = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          await reader.cancel();
          return null;
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      return /^\uFEFF?BEGIN:VCALENDAR/i.test(text) ? text : null;
    }
  } catch {
    // Slow, unreachable or not a calendar: all the same to the caller.
  }
  return null;
}

// Clock times are kept as if they were UTC, so adding a day never shifts them.
const clocks = new Map<string, Intl.DateTimeFormat | null>();
function clockFor(zone: string) {
  if (!clocks.has(zone)) {
    let clock: Intl.DateTimeFormat | null = null;
    try {
      clock = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      });
    } catch {
      // Not a zone this runtime knows.
    }
    clocks.set(zone, clock);
  }
  return clocks.get(zone) ?? null;
}
function toClock(instant: number, zone: string) {
  if (zone === 'UTC') return instant;
  const part = Object.fromEntries(
    clockFor(zone)!
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(
    part.year,
    part.month - 1,
    part.day,
    part.hour,
    part.minute,
    part.second,
  );
}
function toInstant(clock: number, zone: string) {
  if (zone === 'UTC') return clock;
  const guess = clock - (toClock(clock, zone) - clock);
  return guess - (toClock(guess, zone) - clock);
}
const between = (clock: number, from: string, to: string) =>
  from === to ? clock : toClock(toInstant(clock, from), to);

type Property = { params: Record<string, string>; value: string };
type Raw = Map<string, Property[]>;
type Moment = { clock: number; zone: string; allDay: boolean };

function rawEvents(text: string) {
  const events: Raw[] = [];
  const open: string[] = [];
  let event: Raw | null = null;
  for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    // Each character can match only one way, so a malformed line can't stall this.
    const match = /^([\w-]+)((?:;(?:[^":]|"[^"]*")*)?):(.*)$/.exec(line);
    if (!match) continue;
    const name = match[1].toUpperCase();
    const value = match[3];
    if (name === 'BEGIN') {
      open.push(value.toUpperCase());
      if (open.at(-1) === 'VEVENT') event = new Map();
    } else if (name === 'END') {
      if (open.pop() === 'VEVENT' && event) {
        events.push(event);
        event = null;
      }
      if (events.length > MAX_EVENTS) break;
    } else if (event && open.at(-1) === 'VEVENT') {
      const params = Object.fromEntries(
        [...match[2].matchAll(/;([\w-]+)=("[^"]*"|[^;]*)/g)].map(
          ([, key, raw]) => [key.toUpperCase(), raw.replace(/^"|"$/g, '')],
        ),
      );
      event.set(name, [...(event.get(name) ?? []), { params, value }]);
    }
  }
  return events;
}
const plain = (property?: Property) =>
  (property?.value ?? '')
    .replace(/(?:\\n)+/gi, ', ')
    .replace(/\\([\\;,])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

function moments(property: Property | undefined, home: string): Moment[] {
  if (!property) return [];
  const { TZID = '' } = property.params;
  const zone = TZID && clockFor(TZID) ? TZID : home;
  return property.value.split(',').flatMap((value) => {
    const match = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/.exec(
      value.trim(),
    );
    if (!match) return [];
    const [year, month, day, hour, minute, second] = match
      .slice(1, 7)
      .map((part) => Number(part ?? 0));
    return [
      {
        clock: Date.UTC(year, month - 1, day, hour, minute, second),
        zone: match[7] ? 'UTC' : zone,
        allDay: match[4] === undefined,
      },
    ];
  });
}

function duration(value: string) {
  const match =
    /^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(
      value,
    );
  if (!match) return 0;
  const [weeks, days, hours, minutes] = match
    .slice(1, 5)
    .map((part) => Number(part ?? 0));
  return ((weeks * 7 + days) * 24 + hours) * 60 + minutes;
}

/** Start times of a repeating event up to a last one, in the event's own zone. */
function occurrences(start: Moment, rule: string, last: number) {
  const parts = Object.fromEntries(
    rule
      .toUpperCase()
      .split(';')
      .filter(Boolean)
      .map((part) => part.split('=')),
  ) as Record<string, string | undefined>;
  const numbers = (name: string) =>
    parts[name]?.split(',').map(Number).filter(Number.isInteger) ?? [];
  const weekdays = (parts.BYDAY?.split(',') ?? []).map((part) => ({
    place: parseInt(part, 10) || 0,
    day: DAYS.indexOf(part.slice(-2)),
  }));
  const interval = Math.max(1, Number(parts.INTERVAL) || 1);
  const frequency = parts.FREQ ?? '';
  const months = numbers('BYMONTH');
  if (
    Object.keys(parts).some((name) => !RULE_PARTS.has(name)) ||
    !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(frequency) ||
    weekdays.some(({ day }) => day < 0) ||
    (frequency === 'YEARLY' && weekdays.length && !months.length) ||
    (parts.BYSETPOS && !['MONTHLY', 'YEARLY'].includes(frequency))
  )
    return null;

  const until = moments(
    parts.UNTIL ? { params: {}, value: parts.UNTIL } : undefined,
    start.zone,
  )[0];
  const end = Math.min(
    last,
    until
      ? until.allDay
        ? until.clock + DAY - 1
        : between(until.clock, until.zone, start.zone)
      : Infinity,
  );
  const count = Number(parts.COUNT) || Infinity;
  const midnight = Math.floor(start.clock / DAY) * DAY;
  const atTime = start.clock - midnight;
  const first = new Date(midnight);

  const inMonth = (year: number, month: number) => {
    const opening = Date.UTC(year, month, 1);
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const dates = numbers('BYMONTHDAY');
    const days = Array.from({ length }, (_, index) => index + 1).filter(
      (date) => {
        const day = (new Date(opening).getUTCDay() + date - 1) % 7;
        const onDate =
          dates.includes(date) || dates.includes(date - length - 1);
        const onDay = weekdays.some(
          (wanted) =>
            wanted.day === day &&
            (!wanted.place ||
              wanted.place === Math.ceil(date / 7) ||
              wanted.place === -Math.ceil((length - date + 1) / 7)),
        );
        if (dates.length && weekdays.length) return onDate && onDay;
        if (dates.length) return onDate;
        return weekdays.length ? onDay : date === first.getUTCDate();
      },
    );
    const places = numbers('BYSETPOS');
    return (
      places.length
        ? days.filter(
            (_, index) =>
              places.includes(index + 1) ||
              places.includes(index - days.length),
          )
        : days
    ).map((date) => opening + (date - 1) * DAY);
  };
  const period = (index: number): number[] => {
    if (frequency === 'DAILY') return [midnight + index * interval * DAY];
    if (frequency === 'WEEKLY') {
      const opening = DAYS.indexOf(parts.WKST ?? 'MO');
      const week =
        midnight -
        ((first.getUTCDay() - opening + 7) % 7) * DAY +
        index * interval * 7 * DAY;
      const wanted = weekdays.length
        ? weekdays.map(({ day }) => day)
        : [first.getUTCDay()];
      return wanted
        .map((day) => week + ((day - opening + 7) % 7) * DAY)
        .sort((a, b) => a - b);
    }
    if (frequency === 'MONTHLY') {
      const month = first.getUTCMonth() + index * interval;
      return inMonth(
        first.getUTCFullYear() + Math.floor(month / 12),
        month % 12,
      );
    }
    return (months.length ? months : [first.getUTCMonth() + 1])
      .sort((a, b) => a - b)
      .flatMap((month) =>
        inMonth(first.getUTCFullYear() + index * interval, month - 1),
      );
  };
  // The first time always counts, even when the rule itself would miss it.
  const found = [start.clock];
  for (let index = 0; index < 20_000; index += 1) {
    const days = period(index);
    if (frequency === 'DAILY' ? days[0] > end : opens(index) > end) break;
    for (const day of days) {
      const date = new Date(day);
      if (months.length && !months.includes(date.getUTCMonth() + 1)) continue;
      if (
        frequency === 'DAILY' &&
        weekdays.length &&
        !weekdays.some((wanted) => wanted.day === date.getUTCDay())
      )
        continue;
      const clock = day + atTime;
      if (clock <= start.clock) continue;
      if (clock > end || found.length >= count) return found;
      found.push(clock);
    }
  }
  return found;

  function opens(index: number) {
    if (frequency === 'WEEKLY')
      return midnight + (index * interval * 7 - 7) * DAY;
    return frequency === 'MONTHLY'
      ? Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index * interval)
      : Date.UTC(first.getUTCFullYear() + index * interval, 0);
  }
}

/** Every timed event between two days, both included, in the given time zone. */
export function parseFeed(
  text: string,
  home: string,
  from: string,
  to: string,
  amountFromDescription?: (description: string) => number | undefined,
): Feed {
  const raws = rawEvents(text);
  // Identical schedules can share expansion work, but not event exceptions.
  // Bound retained clocks as well as pattern count; nothing survives this read.
  const repeats = new Map<string, number[] | null>();
  let retainedClocks = 0;
  const uid = (raw: Raw) => raw.get('UID')?.[0].value ?? '';
  // A visit moved on its own is a second event that names the time it replaces.
  const replaced = new Map<string, Moment[]>();
  for (const raw of raws)
    for (const moment of moments(raw.get('RECURRENCE-ID')?.[0], home))
      replaced.set(uid(raw), [...(replaced.get(uid(raw)) ?? []), moment]);

  const opening = Date.parse(`${from}T00:00:00Z`);
  const closing = Date.parse(`${to}T00:00:00Z`) + DAY;
  const events: FeedEvent[] = [];
  let skipped = 0;
  let unclear = 0;
  for (const raw of raws) {
    const [start] = moments(raw.get('DTSTART')?.[0], home);
    if (!start || raw.get('STATUS')?.[0].value.toUpperCase() === 'CANCELLED')
      continue;
    const [finish] = moments(raw.get('DTEND')?.[0], home);
    const minutes = finish
      ? Math.round(
          (toInstant(finish.clock, finish.zone) -
            toInstant(start.clock, start.zone)) /
            60_000,
        )
      : duration(raw.get('DURATION')?.[0].value ?? '');
    const single = raw.has('RECURRENCE-ID');
    const rule = single ? undefined : raw.get('RRULE')?.[0].value;
    let clocks: number[] | null = [start.clock];
    if (rule) {
      // A day's slack covers events kept in a zone ahead of or behind home.
      const key = JSON.stringify([start.clock, start.zone, start.allDay, rule]);
      if (repeats.has(key)) clocks = repeats.get(key)?.slice() ?? null;
      else {
        clocks = occurrences(start, rule, closing + DAY);
        const length = clocks?.length ?? 0;
        if (repeats.size < 64 && retainedClocks + length <= 20_000) {
          repeats.set(key, clocks?.slice() ?? null);
          retainedClocks += length;
        }
      }
      if (!clocks) {
        unclear += 1;
        clocks = [start.clock];
      }
    }
    const inZone = (moment: Moment) =>
      moment.allDay
        ? moment.clock
        : between(moment.clock, moment.zone, start.zone);
    if (!single) {
      for (const property of raw.get('RDATE') ?? [])
        clocks.push(...moments(property, home).map(inZone));
      const gone = new Set(
        [
          ...(raw.get('EXDATE') ?? []).flatMap((value) => moments(value, home)),
          ...(replaced.get(uid(raw)) ?? []),
        ].map(inZone),
      );
      clocks = [...new Set(clocks)].filter((clock) => !gone.has(clock));
    }
    const here = clocks
      .filter((clock) => clock > opening - 2 * DAY && clock < closing + DAY)
      .map((clock) => (start.allDay ? clock : between(clock, start.zone, home)))
      .filter((clock) => clock >= opening && clock < closing);
    if (!here.length) continue;
    if (start.allDay || minutes < 1 || minutes > 720) {
      skipped += 1;
      continue;
    }
    // Unfold once per event. Don't use alarm notes, or guess between duplicate fields.
    const notes = raw.get('DESCRIPTION');
    const amountCents =
      amountFromDescription && notes?.length === 1
        ? amountFromDescription(
            notes[0].value.replace(/\\([nN\\;,])/g, (_, c) =>
              c.toLowerCase() === 'n' ? '\n' : c,
            ),
          )
        : undefined;
    const title = plain(raw.get('SUMMARY')?.[0]).slice(0, 100);
    const place = plain(raw.get('LOCATION')?.[0]).slice(0, 200);
    for (const clock of here) {
      const stamp = new Date(clock).toISOString();
      events.push({
        on: stamp.slice(0, 10),
        time: stamp.slice(11, 16),
        minutes,
        title,
        place,
        ...(amountCents === undefined ? {} : { amountCents }),
      });
    }
  }
  // Both keys are fixed-width ISO fields. Comparing them directly avoids
  // allocating two timestamp strings and collating them on every comparison.
  events.sort((a, b) => {
    if (a.on !== b.on) return a.on < b.on ? -1 : 1;
    return a.time === b.time ? 0 : a.time < b.time ? -1 : 1;
  });
  return { events: events.slice(0, MAX_EVENTS), skipped, unclear };
}
