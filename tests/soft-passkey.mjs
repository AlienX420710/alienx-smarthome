import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from 'node:crypto';
import { isoCBOR } from '@simplewebauthn/server/helpers';

const b64 = (value) => Buffer.from(value).toString('base64url');
const sha256 = (value) => createHash('sha256').update(value).digest();

/** A software passkey for tests: answers the way a phone would, or wrongly on request. */
export function softPasskey(origin, rpID = new URL(origin).hostname) {
  const id = randomBytes(16);
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const key = publicKey.export({ format: 'jwk' });
  let counter = 0;
  const client = (type, challenge, from = origin) =>
    Buffer.from(
      JSON.stringify({ type, challenge, origin: from, crossOrigin: false }),
    );
  const head = (flags) => {
    const count = Buffer.alloc(4);
    count.writeUInt32BE(++counter);
    return Buffer.concat([sha256(rpID), Buffer.from([flags]), count]);
  };
  const answer = (response) =>
    JSON.stringify({
      id: b64(id),
      rawId: b64(id),
      type: 'public-key',
      clientExtensionResults: {},
      response,
    });
  return {
    id: b64(id),
    add(options, { verified = true } = {}) {
      const cose = isoCBOR.encode(
        new Map([
          [1, 2],
          [3, -7],
          [-1, 1],
          [-2, new Uint8Array(Buffer.from(key.x, 'base64url'))],
          [-3, new Uint8Array(Buffer.from(key.y, 'base64url'))],
        ]),
      );
      const authData = Buffer.concat([
        head(verified ? 0x45 : 0x41),
        Buffer.alloc(16),
        Buffer.from([0, id.length]),
        id,
        cose,
      ]);
      return answer({
        clientDataJSON: b64(client('webauthn.create', options.challenge)),
        attestationObject: b64(
          isoCBOR.encode(
            new Map([
              ['fmt', 'none'],
              ['attStmt', new Map()],
              ['authData', new Uint8Array(authData)],
            ]),
          ),
        ),
        transports: ['internal'],
      });
    },
    signIn(options, { verified = true, from } = {}) {
      const authenticatorData = head(verified ? 0x05 : 0x01);
      const data = client('webauthn.get', options.challenge, from);
      return answer({
        clientDataJSON: b64(data),
        authenticatorData: b64(authenticatorData),
        signature: b64(
          sign(
            'sha256',
            Buffer.concat([authenticatorData, sha256(data)]),
            privateKey,
          ),
        ),
      });
    },
  };
}
