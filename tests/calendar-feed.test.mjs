import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(
  new URL('../src/calendar-feed.ts', import.meta.url),
  'utf8',
);
const { feedAddress, parseFeed, readFeed } = await import(
  `data:text/javascript,${encodeURIComponent(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
  )}`
);
const link = 'webcal://p52-caldav.icloud.com/published/2/token';
const wrap = (...events) =>
  [
    'BEGIN:VCALENDAR',
    'BEGIN:VTIMEZONE',
    'TZID:America/Chicago',
    'BEGIN:STANDARD',
    'DTSTART:20071104T020000',
    'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...events.flatMap((lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT']),
    'END:VCALENDAR',
    '',
  ].join('\r\n');
const local = (name, time) => `${name};TZID=America/Chicago:${time}`;
const read = (events, from = '2027-01-01', to = '2027-04-30') =>
  parseFeed(wrap(...events), 'America/Chicago', from, to);
const starts = (rule, start = '20270105T090000', to, ...more) =>
  read(
    [
      [
        'UID:1',
        local('DTSTART', start),
        'DURATION:PT2H',
        `RRULE:${rule}`,
        ...more,
      ],
    ],
    undefined,
    to,
  ).events.map(({ on, time }) => `${on.slice(5)} ${time}`);

test('only published iCloud calendar links are ever requested', async (t) => {
  assert.equal(
    feedAddress(` ${link}?x=1#y `),
    'https://p52-caldav.icloud.com/published/2/token',
  );
  for (const bad of [
    '',
    'token',
    'http://p52-caldav.icloud.com/published/2/token',
    'https://p52-caldav.icloud.com.example.com/published/2/token',
    'https://example.com/published/2/token',
    'https://p52-caldav.icloud.com:8443/published/2/token',
    'https://me@p52-caldav.icloud.com/published/2/token',
    'https://p52-caldav.icloud.com/12345/principal/',
    'https://127.0.0.1/published/2/token',
  ])
    assert.equal(feedAddress(bad), null, bad);
  const asked = [];
  let answer;
  t.mock.method(globalThis, 'fetch', async (url) => {
    asked.push(url);
    return answer(url);
  });
  answer = () => new Response('BEGIN:VCALENDAR\r\n');
  assert.equal(await readFeed('https://example.com/published/2/a'), null);
  assert.equal(asked.length, 0);
  assert.match(await readFeed(link), /^BEGIN:VCALENDAR/);
  const move = (location) => () =>
    new Response(null, { status: 302, headers: { location } });
  answer = move('https://example.com/published/2/token');
  asked.length = 0;
  assert.equal(await readFeed(link), null);
  assert.equal(asked.length, 1);
  answer = move(link);
  asked.length = 0;
  assert.equal(await readFeed(link), null);
  assert.equal(asked.length, 3);
  for (const failure of [
    () => new Response('gone', { status: 404 }),
    () => new Response('<html>'),
    () => new Response(`BEGIN:VCALENDAR${'x'.repeat(2_000_001)}`),
    () => Promise.reject(new Error('down')),
  ]) {
    answer = failure;
    assert.equal(await readFeed(link), null);
  }
});

test('titles, places, alarms and folded lines are read plainly', () => {
  const { events } = read([
    [
      'UID:1',
      'SUMMARY:Test\\, Home',
      'LOCATION;X="a:b;c":1 Test St\\nMenasha WI  5',
      ' 4952\\, United States',
      'DESCRIPTION:private words',
      local('DTSTART', '20270105T090000'),
      local('DTEND', '20270105T113000'),
      'BEGIN:VALARM',
      'SUMMARY:Alarm',
      'DTSTART:20200101T000000',
      'END:VALARM',
    ],
  ]);
  assert.deepEqual(events, [
    {
      on: '2027-01-05',
      time: '09:00',
      minutes: 150,
      title: 'Test, Home',
      place: '1 Test St, Menasha WI 54952, United States',
    },
  ]);
});

test('only an opted-in amount survives event notes, repeats and replacements', () => {
  const text = wrap(
    [
      'UID:a',
      'DTSTART:20270106T100000',
      'DURATION:PT1H',
      'RRULE:FREQ=WEEKLY;COUNT=3',
      'DESCRIPTION:private\\n$1\\,2',
      ' 00.50',
      'BEGIN:VALARM',
      'DESCRIPTION:$5',
      'END:VALARM',
    ],
    [
      'UID:a',
      'RECURRENCE-ID:20270113T100000',
      'DTSTART:20270113T110000',
      'DURATION:PT1H',
      'DESCRIPTION:$0',
    ],
    [
      'UID:b',
      'DTSTART:20270108T100000',
      'DURATION:PT1H',
      'DESCRIPTION:$3',
      'DESCRIPTION:$4',
    ],
  );
  const args = [text, 'America/Chicago', '2027-01-01', '2027-01-31'];
  assert.ok(
    parseFeed(...args).events.every((event) => !('amountCents' in event)),
  );
  const read = [];
  const { events } = parseFeed(...args, (notes) => {
    read.push(notes);
    return notes === '$0' ? 0 : 120050;
  });
  assert.deepEqual(read, ['private\n$1,200.50', '$0']);
  assert.deepEqual(
    events.map((event) => event.amountCents),
    [120050, undefined, 0, 120050],
  );
  assert.doesNotMatch(JSON.stringify(events), /private|DESCRIPTION|\$/);
});

test('times from other zones land at the right local time', () => {
  const at = (...lines) => {
    const [{ on, time }] = read([['UID:1', 'DURATION:PT1H', ...lines]]).events;
    return `${on} ${time}`;
  };
  assert.equal(at('DTSTART:20270106T020000Z'), '2027-01-05 20:00');
  assert.equal(at('DTSTART:20270406T020000Z'), '2027-04-05 21:00');
  assert.equal(at('DTSTART:20270105T090000'), '2027-01-05 09:00');
  assert.equal(
    at('DTSTART;TZID=America/New_York:20270105T090000'),
    '2027-01-05 08:00',
  );
  assert.equal(at('DTSTART;TZID=Nowhere:20270105T090000'), '2027-01-05 09:00');
});

test('repeats follow the rule and keep their clock time', () => {
  assert.deepEqual(starts('FREQ=WEEKLY;COUNT=3'), [
    '01-05 09:00',
    '01-12 09:00',
    '01-19 09:00',
  ]);
  // Clocks change on March 14.
  assert.deepEqual(
    starts('FREQ=WEEKLY;INTERVAL=2;UNTIL=20270323T140000Z', '20270223T090000'),
    ['02-23 09:00', '03-09 09:00', '03-23 09:00'],
  );
  assert.deepEqual(
    starts(
      'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;WKST=SU',
      undefined,
      '2027-01-31',
    ),
    ['01-05 09:00', '01-07 09:00', '01-19 09:00', '01-21 09:00'],
  );
  assert.deepEqual(starts('FREQ=MONTHLY;BYDAY=1TU', undefined, '2027-03-31'), [
    '01-05 09:00',
    '02-02 09:00',
    '03-02 09:00',
  ]);
  assert.deepEqual(
    starts('FREQ=MONTHLY;BYDAY=-1FR', '20270129T090000', '2027-03-31'),
    ['01-29 09:00', '02-26 09:00', '03-26 09:00'],
  );
  assert.deepEqual(
    starts(
      'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
      '20270129T090000',
      '2027-03-31',
    ),
    ['01-29 09:00', '02-26 09:00', '03-31 09:00'],
  );
  assert.deepEqual(starts('FREQ=MONTHLY', '20270131T090000'), [
    '01-31 09:00',
    '03-31 09:00',
  ]);
  assert.deepEqual(starts('FREQ=DAILY;INTERVAL=3;UNTIL=20270111'), [
    '01-05 09:00',
    '01-08 09:00',
    '01-11 09:00',
  ]);
  assert.deepEqual(starts('FREQ=YEARLY', '20200105T090000'), ['01-05 09:00']);
  // Counted from the first time, however long ago that was.
  assert.deepEqual(starts('FREQ=WEEKLY;COUNT=54', '20251230T090000'), [
    '01-05 09:00',
  ]);
});

test('removed and moved visits are honored', () => {
  const series = [
    'UID:1',
    'SUMMARY:A',
    local('DTSTART', '20270105T090000'),
    'DURATION:PT2H',
    'RRULE:FREQ=WEEKLY;COUNT=4',
    'EXDATE:20270112T150000Z',
  ];
  const moved = [
    'UID:1',
    'SUMMARY:A',
    local('RECURRENCE-ID', '20270119T090000'),
    local('DTSTART', '20270120T130000'),
    'DURATION:PT2H',
  ];
  const cancelled = [
    'UID:1',
    'STATUS:CANCELLED',
    local('RECURRENCE-ID', '20270126T090000'),
    local('DTSTART', '20270126T090000'),
  ];
  assert.deepEqual(
    read([moved, series, cancelled]).events.map(({ on, time }) => [on, time]),
    [
      ['2027-01-05', '09:00'],
      ['2027-01-20', '13:00'],
    ],
  );
});

test('events that cannot be planned are counted, not guessed', () => {
  const feed = read([
    ['UID:1', 'DTSTART;VALUE=DATE:20270105', 'DTEND;VALUE=DATE:20270106'],
    ['UID:2', local('DTSTART', '20270105T090000'), 'DURATION:P2D'],
    ['UID:3', 'DTSTART;VALUE=DATE:20200105'],
    [
      'UID:4',
      local('DTSTART', '20270105T090000'),
      'DURATION:PT1H',
      'RRULE:FREQ=HOURLY',
    ],
    ['UID:5', 'DTSTART:nonsense'],
  ]);
  assert.deepEqual([feed.events.length, feed.skipped, feed.unclear], [1, 2, 1]);
  assert.deepEqual(
    parseFeed('nonsense', 'America/Chicago', '2027-01-01', '2027-02-01').events,
    [],
  );
});

test('a year of a busy calendar is quick to read', () => {
  const events = Array.from({ length: 300 }, (_, index) => [
    `UID:${index}`,
    local('DTSTART', '20200107T090000'),
    'DURATION:PT2H',
    'RRULE:FREQ=WEEKLY',
  ]);
  const began = performance.now();
  assert.ok(read(events, '2027-01-01', '2027-12-31').events.length > 0);
  assert.ok(performance.now() - began < 1000);
});

test('matching repeat patterns keep independent added and excluded dates', () => {
  const events = read(
    [
      [
        'UID:a',
        'SUMMARY:A',
        local('DTSTART', '20270105T090000'),
        'DURATION:PT2H',
        'RRULE:FREQ=WEEKLY;COUNT=3',
        local('RDATE', '20270113T090000'),
        local('EXDATE', '20270112T090000'),
      ],
      [
        'UID:b',
        'SUMMARY:B',
        local('DTSTART', '20270105T090000'),
        'DURATION:PT2H',
        'RRULE:FREQ=WEEKLY;COUNT=3',
        local('EXDATE', '20270119T090000'),
      ],
    ],
    '2027-01-01',
    '2027-01-31',
  ).events;
  assert.deepEqual(
    events.filter((event) => event.title === 'A').map((event) => event.on),
    ['2027-01-05', '2027-01-13', '2027-01-19'],
  );
  assert.deepEqual(
    events.filter((event) => event.title === 'B').map((event) => event.on),
    ['2027-01-05', '2027-01-12'],
  );
});

test('malformed lines are passed over without slowing down', () => {
  const began = performance.now();
  for (const line of [
    `A;B=${','.repeat(100_000)}`,
    `A${';-=,'.repeat(50_000)}`,
    `A;"${'"'.repeat(100_000)}`,
  ])
    assert.deepEqual(read([['UID:1', line]]).events, []);
  assert.ok(performance.now() - began < 1000);
});
