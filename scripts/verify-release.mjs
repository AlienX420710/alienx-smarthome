import { site } from './site-config.mjs';
const expected = process.env.EXPECTED_REVISION;
if (!/^[a-f0-9]{40}$/.test(expected ?? ''))
  throw Error('EXPECTED_REVISION must be a full Git SHA');
const minutes = Number(process.env.RELEASE_WAIT_MINUTES || 15);
if (!Number.isInteger(minutes) || minutes < 1 || minutes > 45)
  throw Error('RELEASE_WAIT_MINUTES must be from 1 to 45');
const deadline = Date.now() + minutes * 60 * 1000;
while (Date.now() < deadline) {
  try {
    const response = await fetch(
      new URL(`/api/release?_revision=${expected}-${Date.now()}`, site.origin),
      {
        redirect: 'error',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store', Pragma: 'no-cache' },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (response.ok && (await response.json()).revision === expected) {
      console.log(`Verified production revision ${expected}`);
      process.exit(0);
    }
  } catch {}
  console.log(`Waiting for exact production revision ${expected}`);
  await new Promise((resolve) => setTimeout(resolve, 10000));
}
throw Error('Production did not reach the expected revision');
