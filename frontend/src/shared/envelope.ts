import { decrypt, encrypt } from "../cache/crypto";

// The one wire format for sensitive request and response bodies.
export interface Envelope {
  kid: string;
  iv: string;
  data: string;
}
export interface PayloadKey {
  kid: string;
  key: CryptoKey;
}
// What a body belongs to. Authenticated, so it cannot be replayed elsewhere.
export interface Exchange {
  direction: "request" | "response";
  method: "GET" | "PATCH";
  path: string;
  user: string;
}
export class PayloadError extends Error {
  constructor() {
    super("The data could not be read securely.");
  }
}

function toBase64(buffer: ArrayBuffer | Uint8Array) {
  let text = "";
  for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte);
  return btoa(text);
}
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const contextOf = (kid: string, e: Exchange) =>
  JSON.stringify([kid, e.direction, e.method, e.path, e.user]);

export async function seal(
  { kid, key }: PayloadKey,
  value: unknown,
  exchange: Exchange,
): Promise<Envelope> {
  const { iv, data } = await encrypt(key, value, contextOf(kid, exchange));
  return { kid, iv: toBase64(iv), data: toBase64(data) };
}

// Fails on anything that is not a valid envelope, including plain JSON.
export async function unseal<T>(
  { kid, key }: PayloadKey,
  envelope: unknown,
  exchange: Exchange,
): Promise<T> {
  try {
    const sealed = envelope as Envelope;
    if (sealed.kid !== kid) throw Error("Unknown key ID");
    return await decrypt<T>(
      key,
      { iv: fromBase64(sealed.iv), data: fromBase64(sealed.data).buffer },
      contextOf(kid, exchange),
    );
  } catch {
    throw new PayloadError();
  }
}
