// Reads the daily totals a separate watcher records about this site. The site
// itself only ever reads them, so an outage here cannot rewrite its own history.
type Row = {
  day: string;
  checks: number;
  answered: number;
  last_check_at: number;
};
type Database = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      all<T>(): Promise<{ results: T[] }>;
    };
  };
};
type Store = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

const FRESH_SECONDS = 300;
const HEADERS = { 'X-Content-Type-Options': 'nosniff' };

const calendarDay = (time: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(time);

/**
 * Answers with up to `length` days ending today. One stored answer is reused for
 * five minutes per location, whatever the query string, so visitors cannot run
 * up database reads. A failed read is an error, never an empty history.
 */
export async function uptimeResponse(
  database: Database | undefined,
  request: Request,
  store: Store,
  {
    timeZone = 'America/Chicago',
    length = 90,
    now = Date.now(),
  }: { timeZone?: string; length?: number; now?: number } = {},
): Promise<Response> {
  const url = new URL(request.url);
  const key = new Request(url.origin + url.pathname.replace(/\/+$/, ''));
  const stored = await store.match(key).catch(() => undefined);
  if (stored) return stored;
  const today = calendarDay(now, timeZone);
  const first = new Date(`${today}T00:00:00Z`);
  first.setUTCDate(first.getUTCDate() - (length - 1));
  let rows: Row[];
  try {
    if (!database) throw new Error('No uptime database');
    ({ results: rows } = await database
      .prepare(
        'SELECT day, checks, answered, last_check_at FROM uptime_days WHERE day BETWEEN ?1 AND ?2 ORDER BY day',
      )
      .bind(first.toISOString().slice(0, 10), today)
      .all<Row>());
  } catch {
    console.error('Uptime history could not be read.');
    return Response.json(
      { error: 'Uptime history is unavailable.' },
      { status: 503, headers: { ...HEADERS, 'Cache-Control': 'no-store' } },
    );
  }
  const response = Response.json(
    {
      today,
      lastCheckAt: rows.at(-1)?.last_check_at ?? null,
      days: rows.map(({ day, checks, answered }) => ({
        day,
        checks,
        answered,
      })),
    },
    {
      headers: {
        ...HEADERS,
        'Cache-Control': `public, max-age=${FRESH_SECONDS}`,
      },
    },
  );
  // Storing is an optimization; failing to store must not hide the answer.
  await store.put(key, response.clone()).catch(() => undefined);
  return response;
}
