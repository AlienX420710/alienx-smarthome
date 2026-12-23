import assert from 'node:assert/strict';
import test from 'node:test';
import { accountState } from '../public/account.js';

test('reads only a sign-in answer and a name', () => {
  assert.deepEqual(accountState({ signedIn: false, name: 'x' }), {
    signedIn: false,
  });
  assert.deepEqual(
    accountState({ signedIn: true, name: '  Pat ', email: 'hidden' }),
    { signedIn: true, name: 'Pat' },
  );
  assert.equal(
    accountState({ signedIn: true, name: 'x'.repeat(200) }).name.length,
    80,
  );
});

test('rejects anything else instead of guessing', () => {
  for (const answer of [null, {}, { signedIn: 'yes' }, { signedIn: true }, []])
    assert.throws(() => accountState(answer));
});
