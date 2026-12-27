import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(
  readFileSync('src/gas-price-engine.ts', 'utf8'),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
);
const gas = {};
new Function('exports', outputText)(gas);

// The published layout: gasoline first, then diesel with its own Midwest line.
const feed = (day = '12/21/26', price = '3.028') => `<?xml version="1.0"?>
<rss><channel><title>Synthetic summary</title><item>
<title>Data For ${day}</title><description><![CDATA[
<b>Regular Gasoline Retail Price</b> (dollars per gallon)<br/>
3.211  ... U.S. <br/> 3.055 ... East Coast <br/>
${price} ... Midwest <br/> 2.700 ... Gulf Coast <br/>
<b>On-Highway Diesel Fuel Retail Price</b><br/>
4.700 ... U.S. <br/> 4.603 ... Midwest <br/>
]]></description></item></channel></rss>`;
const today = '2026-12-27';

test('the gasoline price is read, never the diesel one', () => {
  assert.deepEqual(gas.readGasPrice(feed(), today), {
    price: '3.03',
    day: '2026-12-21',
  });
  const dieselOnly = feed().replace('3.028 ... Midwest', '3.028 ... Elsewhere');
  assert.equal(gas.readGasPrice(dieselOnly, today), null);
});

test('an old, future, impossible or changed summary fills in nothing', () => {
  for (const text of [
    feed('11/30/26'),
    feed('01/04/27'),
    feed('99/99/26'),
    feed('12/21/26', '0.500'),
    feed('12/21/26', '9.900'),
    '',
    '<html>Moved</html>',
  ])
    assert.equal(gas.readGasPrice(text, today), null);
});

test('one bounded request carries nothing private; any fault means type it', async () => {
  const calls = [];
  const read = (answer) =>
    gas.midwestGasPrice(today, async (...args) => {
      calls.push(args);
      return answer();
    });
  assert.equal((await read(() => new Response(feed()))).price, '3.03');
  const [url, init] = calls[0];
  assert.equal(
    url,
    'https://www.eia.gov/petroleum/gasdiesel/includes/gas_diesel_rss.xml',
  );
  assert.equal(init.redirect, 'manual');
  assert.deepEqual(init.headers, { Accept: 'text/xml' });
  assert.ok(init.signal instanceof AbortSignal);
  for (const answer of [
    () => new Response(feed(), { status: 503 }),
    () => Response.redirect('https://example.com/'),
    () => new Response(feed() + ' '.repeat(50_000)),
    () => {
      throw Error('offline');
    },
  ])
    assert.equal(await read(answer), null);
});
