// Web Push with no provider or dependency: VAPID sign-in (RFC 8292) and message
// encryption (RFC 8291, aes128gcm), all with WebCrypto. The browser maker's push
// service delivers a message but cannot read it. Callers own records and wording.

const SEND_TIMEOUT_MS = 8_000;
const DAY_SECONDS = 86_400;
const text = (value: string) => new TextEncoder().encode(value);

export function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return btoa(String.fromCharCode(...view))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

/** Null for anything that isn't base64url. */
export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  try {
    const decoded = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const joined = new Uint8Array(parts.reduce((size, p) => size + p.length, 0));
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  return joined;
}

export type PushSubscriptionKeys = {
  endpoint: string;
  /** The browser's public key: 65 bytes, base64url. */
  p256dh: string;
  /** The browser's 16-byte secret, base64url. */
  auth: string;
};
export type PushMessage = {
  title: string;
  body: string;
  /** The page on this site that a tap opens. */
  url: string;
  /** A newer message with the same tag replaces the older one. */
  tag: string;
};
export type PushKeys = { publicKey: string; signing: CryptoKey };
export type PushResult = 'sent' | 'gone' | 'failed';

/** The browser supplies the endpoint, so only real push services are accepted. */
export function allowedEndpoint(endpoint: string): boolean {
  if (endpoint.length > 1024 || !URL.canParse(endpoint)) return false;
  const { protocol, port, username, password, hostname } = new URL(endpoint);
  return (
    protocol === 'https:' &&
    !port &&
    !username &&
    !password &&
    ([
      'fcm.googleapis.com',
      'updates.push.services.mozilla.com',
      'web.push.apple.com',
    ].includes(hostname) ||
      hostname.endsWith('.push.apple.com') ||
      hostname.endsWith('.notify.windows.com'))
  );
}

/** Checks the JSON a browser sends for a subscription; null if it isn't valid. */
export function readSubscription(json: string): PushSubscriptionKeys | null {
  let input;
  try {
    input = JSON.parse(json);
  } catch {
    return null;
  }
  const endpoint = input?.endpoint;
  const p256dh = input?.keys?.p256dh;
  const auth = input?.keys?.auth;
  if (
    typeof endpoint !== 'string' ||
    typeof p256dh !== 'string' ||
    typeof auth !== 'string' ||
    !allowedEndpoint(endpoint)
  )
    return null;
  const key = fromBase64Url(p256dh);
  if (key?.length !== 65 || key[0] !== 4) return null;
  if (fromBase64Url(auth)?.length !== 16) return null;
  return { endpoint, p256dh, auth };
}

// One setting holds "<public>.<private>", so the two halves can never drift apart.
function splitKeys(setting: string | undefined) {
  const [publicKey, privateKey, extra] = (setting ?? '').trim().split('.');
  const point = fromBase64Url(publicKey ?? '');
  const scalar = fromBase64Url(privateKey ?? '');
  if (extra !== undefined || point?.length !== 65 || point[0] !== 4)
    return null;
  return scalar?.length === 32 ? { publicKey, privateKey, point } : null;
}

/** The half browsers need to subscribe, or null while push isn't set up. */
export const publicPushKey = (setting: string | undefined) =>
  splitKeys(setting)?.publicKey ?? null;

export async function importPushKeys(
  setting: string | undefined,
): Promise<PushKeys | null> {
  const parts = splitKeys(setting);
  if (!parts) return null;
  try {
    const signing = await crypto.subtle.importKey(
      'jwk',
      {
        kty: 'EC',
        crv: 'P-256',
        x: toBase64Url(parts.point.slice(1, 33)),
        y: toBase64Url(parts.point.slice(33)),
        d: parts.privateKey,
        ext: false,
      },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['sign'],
    );
    return { publicKey: parts.publicKey, signing };
  } catch {
    return null;
  }
}

/** Proves to one push service who is sending. `subject` is this site's address. */
export async function pushAuthorization(
  keys: PushKeys,
  audience: string,
  subject: string,
  now = Date.now(),
): Promise<string> {
  const part = (value: object) => toBase64Url(text(JSON.stringify(value)));
  // Push services refuse anything that lasts more than a day.
  const claims = {
    aud: audience,
    exp: Math.floor(now / 1000) + DAY_SECONDS / 2,
    sub: subject,
  };
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keys.signing,
    text(unsigned),
  );
  return `vapid t=${unsigned}.${toBase64Url(signature)}, k=${keys.publicKey}`;
}

async function derive(
  salt: Uint8Array<ArrayBuffer>,
  material: ArrayBuffer | Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
) {
  const key = await crypto.subtle.importKey('raw', material, 'HKDF', false, [
    'deriveBits',
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      key,
      bytes * 8,
    ),
  );
}

export type SenderKeys = {
  privateKey: CryptoKey;
  publicKey: Uint8Array<ArrayBuffer>;
};
export async function newSenderKeys(): Promise<SenderKeys> {
  const pair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )) as CryptoKeyPair;
  const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
  return {
    privateKey: pair.privateKey,
    publicKey: new Uint8Array(raw as ArrayBuffer),
  };
}

/** Encrypts one message for one browser, with a new salt every time. */
export async function encryptPush(
  message: Uint8Array,
  subscription: Pick<PushSubscriptionKeys, 'p256dh' | 'auth'>,
  sender: SenderKeys,
  salt: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(16)),
): Promise<Uint8Array<ArrayBuffer>> {
  const browserKey = fromBase64Url(subscription.p256dh);
  const browserSecret = fromBase64Url(subscription.auth);
  if (!browserKey || !browserSecret) throw new Error('Bad subscription keys');
  const imported = await crypto.subtle.importKey(
    'raw',
    browserKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const agreed = await crypto.subtle.deriveBits(
    // The standard name; the Workers types spell it `$public`.
    { name: 'ECDH', public: imported } as unknown as Parameters<
      typeof crypto.subtle.deriveBits
    >[0],
    sender.privateKey,
    256,
  );
  const material = await derive(
    browserSecret,
    agreed,
    join(text('WebPush: info\0'), browserKey, sender.publicKey),
    32,
  );
  const [content, nonce] = await Promise.all([
    derive(salt, material, join(text('Content-Encoding: aes128gcm\0')), 16),
    derive(salt, material, join(text('Content-Encoding: nonce\0')), 12),
  ]);
  const key = await crypto.subtle.importKey('raw', content, 'AES-GCM', false, [
    'encrypt',
  ]);
  // One record: the message, then the byte that marks the last record.
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce },
    key,
    join(message, new Uint8Array([2])),
  );
  const header = new Uint8Array(21);
  header.set(salt);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = sender.publicKey.length;
  return join(header, sender.publicKey, new Uint8Array(sealed));
}

/** Apple's one-word reason, such as BadWebPushTopic; anything else is dropped. */
async function refusalReason(response: Response): Promise<string | null> {
  try {
    const { reason } = JSON.parse((await response.text()).slice(0, 500));
    return typeof reason === 'string' && /^[A-Za-z]{1,40}$/.test(reason)
      ? reason
      : null;
  } catch {
    return null;
  }
}

/**
 * Sends one message to several browsers. Results keep the order given; 'gone'
 * means that browser dropped its subscription, so the caller should forget it.
 * Logs never hold an endpoint, key or message.
 */
export async function sendPushes(
  subscriptions: PushSubscriptionKeys[],
  message: PushMessage,
  keys: PushKeys,
  subject: string,
): Promise<PushResult[]> {
  if (!subscriptions.length) return [];
  const sender = await newSenderKeys();
  const passes = new Map<string, Promise<string>>();
  const pass = (service: string) => {
    const saved =
      passes.get(service) ?? pushAuthorization(keys, service, subject);
    passes.set(service, saved);
    return saved;
  };
  // No Topic header: it is optional, and Apple refuses the whole message when it
  // isn't well-formed base64url. The tag inside already replaces an older alert.
  return Promise.all(
    subscriptions.map(async (subscription): Promise<PushResult> => {
      try {
        if (!allowedEndpoint(subscription.endpoint)) return 'gone';
        const response = await fetch(subscription.endpoint, {
          method: 'POST',
          redirect: 'manual',
          headers: {
            Authorization: await pass(new URL(subscription.endpoint).origin),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: String(DAY_SECONDS),
            Urgency: 'high',
          },
          body: await encryptPush(
            text(JSON.stringify(message)),
            subscription,
            sender,
          ),
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
        if (response.status === 404 || response.status === 410) return 'gone';
        if (response.ok) return 'sent';
        console.error('A push service refused a message.', {
          status: response.status,
          reason: await refusalReason(response),
        });
      } catch {
        console.error('A push message could not be sent.');
      }
      return 'failed';
    }),
  );
}
