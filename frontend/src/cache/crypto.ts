export interface Sealed {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}
const bytes = (text: string) => new TextEncoder().encode(text);

// Non-extractable: page code can use the key but cannot read its bytes back.
export function importKey(base64: string) {
  const raw = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

// `context` is authenticated but not encrypted: decryption fails if it differs.
export async function encrypt(
  key: CryptoKey,
  value: unknown,
  context: string,
): Promise<Sealed> {
  // A new random IV for every write. Reusing one would break AES-GCM.
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: bytes(context) },
    key,
    bytes(JSON.stringify(value)),
  );
  return { iv, data };
}

export async function decrypt<T>(
  key: CryptoKey,
  { iv, data }: Sealed,
  context: string,
): Promise<T> {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: bytes(context) },
    key,
    data,
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
