export const GAS_SOURCE = 'https://www.eia.gov/petroleum/gasdiesel/';
const FEED = `${GAS_SOURCE}includes/gas_diesel_rss.xml`;
const MAX_BYTES = 50_000;
export type GasPrice = { price: string; day: string };

/** The Midwest regular price in the U.S. government's weekly summary, or null. */
export function readGasPrice(feed: string, today: string): GasPrice | null {
  const date = feed.match(
    /<title>\s*Data For (\d{1,2})\/(\d{1,2})\/(\d{2})\s*<\/title>/i,
  );
  // Diesel follows in the same text with a Midwest line of its own.
  const regular = feed
    .split(/Regular Gasoline Retail Price/i)[1]
    ?.split(/Diesel/i)[0];
  const price = regular?.match(/(\d\.\d{3})[\s.]*Midwest\b/i)?.[1];
  if (!date || !price) return null;
  const day = `20${date[3]}-${date[1].padStart(2, '0')}-${date[2].padStart(2, '0')}`;
  const age = (Date.parse(today) - Date.parse(day)) / 86_400_000;
  // An old or future week, or an impossible price, is not worth filling in.
  if (!(age >= -1 && age <= 21) || Number(price) < 1 || Number(price) > 9)
    return null;
  return { price: Number(price).toFixed(2), day };
}

/** This week's average, or null so a person types a price. Nothing private is sent. */
export async function midwestGasPrice(
  today: string,
  fetchImpl: typeof fetch = fetch,
): Promise<GasPrice | null> {
  try {
    const response = await fetchImpl(FEED, {
      headers: { Accept: 'text/xml' },
      redirect: 'manual',
      signal: AbortSignal.timeout(2_000),
      // One copy serves every visit for six hours, so the source is asked rarely.
      cf: { cacheEverything: true, cacheTtl: 21_600 },
    } as RequestInit);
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
    return readGasPrice(text + decoder.decode(), today);
  } catch {
    return null;
  }
}
