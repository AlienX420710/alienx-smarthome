import assert from 'node:assert/strict';
import { test } from 'node:test';
import { percentage, uptimeDays } from '../public/uptime-history.js';
import { uptimeResponse } from '../src/uptime.ts';

// 11:30 PM on December 23 in US Central time, already December 24 in UTC.
const now = Date.parse('2026-12-24T05:30:00Z');
const row = {
  day: '2026-12-23',
  checks: 12,
  answered: 11,
  last_check_at: now - 1000,
};
function database(result = [row]) {
  const bound = [];
  return {
    bound,
    prepare: () => ({
      bind: (...values) => {
        bound.push(values);
        return {
          all: async () => {
            if (result instanceof Error) throw result;
            return { results: result };
          },
        };
      },
    }),
  };
}
function store() {
  const kept = new Map();
  return {
    match: async ({ url }) => kept.get(url)?.clone(),
    put: async ({ url }, response) => void kept.set(url, response),
  };
}
const request = (search = '') =>
  new Request(`https://example.test/api/uptime${search}`);

test('history covers ninety local days and is reused whatever the query string', async () => {
  const db = database();
  const cache = store();
  const first = await uptimeResponse(db, request(), cache, { now });
  assert.deepEqual(await first.json(), {
    today: '2026-12-23',
    lastCheckAt: now - 1000,
    days: [{ day: '2026-12-23', checks: 12, answered: 11 }],
  });
  assert.match(first.headers.get('cache-control'), /max-age=300/);
  await uptimeResponse(db, request('?skip=1'), cache, { now });
  await uptimeResponse(db, request('/'), cache, { now });
  assert.deepEqual(db.bound, [['2026-09-25', '2026-12-23']]);
});

test('a failed read is an uncached error without details, never an empty history', async () => {
  const cache = store();
  for (const db of [undefined, database(Error('private-detail'))]) {
    const response = await uptimeResponse(db, request(), cache, { now });
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.doesNotMatch(await response.text(), /private-detail/);
  }
  assert.equal(
    (await uptimeResponse(database(), request(), cache, { now })).status,
    200,
  );
});

test('a broken cache still returns the recorded history', async () => {
  const broken = async () => {
    throw Error('unavailable');
  };
  const response = await uptimeResponse(
    database(),
    request(),
    { match: broken, put: broken },
    { now },
  );
  assert.equal(response.status, 200);
});

test('days without checks stay unchecked and any miss marks its day', () => {
  const days = uptimeDays(
    {
      today: '2026-03-01',
      days: [
        { day: '2026-02-27', checks: 288, answered: 288 },
        { day: '2026-03-01', checks: 10, answered: 9 },
      ],
    },
    4,
  );
  assert.deepEqual(
    days.map(({ day, state }) => [day, state]),
    [
      ['2026-02-26', 'unchecked'],
      ['2026-02-27', 'answered'],
      ['2026-02-28', 'unchecked'],
      ['2026-03-01', 'missed'],
    ],
  );
  for (const payload of [
    null,
    {},
    { today: '2026-03-01' },
    {
      today: '2026-03-01',
      days: [{ day: '2026-03-01', checks: 1, answered: 2 }],
    },
  ])
    assert.throws(() => uptimeDays(payload, 4));
});

test('one miss never rounds back up to 100%', () => {
  assert.equal(percentage(0, 0), null);
  assert.equal(percentage(25920, 25920), '100%');
  assert.equal(percentage(25919, 25920), '99.99%');
  assert.equal(percentage(0, 5), '0%');
});
