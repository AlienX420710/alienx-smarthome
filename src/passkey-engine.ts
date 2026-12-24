import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';

// Passkeys (Face ID, fingerprint, device PIN). The caller stores the challenge, uses it
// once, and keeps the records; nothing here reads a cookie or a database.

export type Passkey = {
  id: string;
  publicKey: string;
  counter: number;
  transports: string;
};
type Site = { origin: string; rpID: string };

/** A passkey belongs to the bare domain, so one works with and without www. */
export function passkeySite(requestUrl: string): Site {
  const { origin, hostname } = new URL(requestUrl);
  return { origin, rpID: hostname.replace(/^www\./, '') };
}

const transports = (value: string) =>
  (value ? value.split(',') : undefined) as never;

function parse<T extends { id: string }>(text: string): T | null {
  try {
    const value = JSON.parse(text);
    return typeof value?.id === 'string' ? value : null;
  } catch {
    return null;
  }
}

export const newPasskeyOptions = (
  site: Site,
  siteName: string,
  person: { handle: string; account: string; name: string },
  existing: Pick<Passkey, 'id' | 'transports'>[],
) =>
  generateRegistrationOptions({
    rpName: siteName,
    rpID: site.rpID,
    userID: new TextEncoder().encode(person.handle),
    userName: person.account,
    userDisplayName: person.name,
    attestationType: 'none',
    excludeCredentials: existing.map((passkey) => ({
      id: passkey.id,
      transports: transports(passkey.transports),
    })),
    authenticatorSelection: {
      residentKey: 'required',
      userVerification: 'required',
    },
    supportedAlgorithmIDs: [-8, -7, -257],
  });

export async function readNewPasskey(
  site: Site,
  challenge: string,
  text: string,
): Promise<Passkey | null> {
  const response = parse<RegistrationResponseJSON>(text);
  if (!response) return null;
  try {
    const result = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: site.origin,
      expectedRPID: site.rpID,
      requireUserVerification: true,
    });
    if (!result.verified) return null;
    const { credential } = result.registrationInfo;
    return {
      id: credential.id,
      publicKey: isoBase64URL.fromBuffer(credential.publicKey),
      counter: credential.counter,
      transports: (credential.transports ?? []).join(','),
    };
  } catch {
    return null;
  }
}

/** No list of passkeys is sent, so the answer never shows who has an account. */
export const passkeySignInOptions = (site: Site) =>
  generateAuthenticationOptions({
    rpID: site.rpID,
    userVerification: 'required',
  });

/** Checks an answer against the saved passkey it names, and returns its new counter. */
export async function checkPasskey<T extends Passkey>(
  site: Site,
  challenge: string,
  text: string,
  find: (id: string) => Promise<T | null>,
): Promise<{ passkey: T; counter: number } | null> {
  const response = parse<AuthenticationResponseJSON>(text);
  const passkey = response && (await find(response.id));
  if (!passkey) return null;
  try {
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: site.origin,
      expectedRPID: site.rpID,
      requireUserVerification: true,
      credential: {
        id: passkey.id,
        publicKey: isoBase64URL.toBuffer(passkey.publicKey),
        counter: passkey.counter,
        transports: transports(passkey.transports),
      },
    });
    return result.verified
      ? { passkey, counter: result.authenticationInfo.newCounter }
      : null;
  } catch {
    return null;
  }
}
