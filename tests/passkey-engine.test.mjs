import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPasskey,
  newPasskeyOptions,
  passkeySignInOptions,
  passkeySite,
  readNewPasskey,
} from '../src/passkey-engine.ts';
import { softPasskey } from './soft-passkey.mjs';

const site = passkeySite('https://www.example.com/account');
const person = { handle: 'person:1', account: 'one@example.com', name: 'One' };
async function added() {
  const phone = softPasskey(site.origin, 'example.com');
  const options = await newPasskeyOptions(site, 'Example', person, []);
  const saved = await readNewPasskey(
    site,
    options.challenge,
    phone.add(options),
  );
  return { phone, options, saved };
}

test('a passkey belongs to the bare domain, whichever host was opened', () => {
  assert.deepEqual(site, {
    origin: 'https://www.example.com',
    rpID: 'example.com',
  });
  assert.equal(passkeySite('https://example.com/').rpID, 'example.com');
});

test('a new passkey needs the device check, and existing ones are excluded', async () => {
  const { phone, options, saved } = await added();
  assert.equal(options.authenticatorSelection.userVerification, 'required');
  assert.equal(options.authenticatorSelection.residentKey, 'required');
  assert.equal(options.attestation, 'none');
  assert.equal(saved.id, phone.id);
  assert.equal(saved.transports, 'internal');
  const next = await newPasskeyOptions(site, 'Example', person, [saved]);
  assert.deepEqual(
    next.excludeCredentials.map(({ id }) => id),
    [saved.id],
  );
  assert.notEqual(next.challenge, options.challenge);
});

test('a passkey is refused for another challenge, site or person check', async () => {
  const { options } = await added();
  const phone = softPasskey(site.origin, 'example.com');
  const read = (text, challenge = options.challenge) =>
    readNewPasskey(site, challenge, text);
  assert.equal(await read(phone.add(options), 'b3RoZXI'), null);
  assert.equal(await read(phone.add(options, { verified: false })), null);
  assert.equal(
    await read(softPasskey(site.origin, 'evil.example').add(options)),
    null,
  );
  for (const text of ['', 'null', '[]', '{"id":1}', '{"id":"x"}'])
    assert.equal(await read(text), null);
});

test('signing in needs the right key, challenge, address and device check', async () => {
  const { phone, saved } = await added();
  const options = await passkeySignInOptions(site);
  assert.equal(options.allowCredentials, undefined);
  assert.equal(options.userVerification, 'required');
  const find = async (id) => (id === saved.id ? saved : null);
  const check = (text, challenge = options.challenge, look = find) =>
    checkPasskey(site, challenge, text, look);

  const good = await check(phone.signIn(options));
  assert.equal(good.passkey, saved);
  assert.ok(good.counter > saved.counter);
  assert.equal(await check(phone.signIn(options), 'b3RoZXI'), null);
  assert.equal(await check(phone.signIn(options, { verified: false })), null);
  assert.equal(
    await check(phone.signIn(options, { from: 'https://evil.example' })),
    null,
  );
  // Another device's signature under this passkey's name.
  const thief = JSON.parse(
    softPasskey(site.origin, 'example.com').signIn(options),
  );
  assert.equal(
    await check(JSON.stringify({ ...thief, id: saved.id, rawId: saved.id })),
    null,
  );
  assert.equal(await check(phone.signIn(options), undefined, () => null), null);
  // A counter that goes backwards means a copied key.
  const ahead = async () => ({ ...saved, counter: 99 });
  assert.equal(await check(phone.signIn(options), undefined, ahead), null);
});
