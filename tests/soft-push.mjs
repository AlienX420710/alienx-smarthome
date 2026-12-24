// A software browser for push tests: it subscribes and decrypts like a real one,
// written separately from the engine it checks. Used only by tests.
import {
  createECDH,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

const pair = () => {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  return ecdh;
};
/** Throwaway sender keys in the "<public>.<private>" form the site is given. */
export function softPushKeys() {
  const keys = pair();
  // About one private key in 256 is a byte short; the site's form is always 32.
  const scalar = Buffer.alloc(32);
  const short = keys.getPrivateKey();
  short.copy(scalar, 32 - short.length);
  return `${keys.getPublicKey('base64url')}.${scalar.toString('base64url')}`;
}
export function softPushBrowser(
  endpoint = `https://web.push.apple.com/${randomBytes(9).toString('hex')}`,
) {
  const keys = pair();
  const auth = randomBytes(16);
  return {
    endpoint,
    json: JSON.stringify({
      endpoint,
      keys: {
        p256dh: keys.getPublicKey('base64url'),
        auth: auth.toString('base64url'),
      },
    }),
    read(body) {
      const bytes = Buffer.from(body);
      const salt = bytes.subarray(0, 16);
      const sender = bytes.subarray(21, 21 + bytes[20]);
      const sealed = bytes.subarray(21 + bytes[20]);
      const derive = (key, from, info, size) =>
        Buffer.from(hkdfSync('sha256', key, from, info, size));
      const material = derive(
        keys.computeSecret(sender),
        auth,
        Buffer.concat([
          Buffer.from('WebPush: info\0'),
          keys.getPublicKey(),
          sender,
        ]),
        32,
      );
      const open = createDecipheriv(
        'aes-128-gcm',
        derive(material, salt, 'Content-Encoding: aes128gcm\0', 16),
        derive(material, salt, 'Content-Encoding: nonce\0', 12),
      );
      open.setAuthTag(sealed.subarray(-16));
      const plain = Buffer.concat([
        open.update(sealed.subarray(0, -16)),
        open.final(),
      ]);
      if (plain.at(-1) !== 2) throw new Error('Missing the last-record byte');
      return JSON.parse(plain.subarray(0, -1).toString());
    },
  };
}
