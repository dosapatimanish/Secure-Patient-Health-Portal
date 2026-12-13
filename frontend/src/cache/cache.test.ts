// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { decrypt, encrypt, importKey } from "./crypto";
import { clearCache, maxAge, openCache, type Entry } from "./store";

// In-memory stand-in for IndexedDB, which the test runtime does not have.
const rows = vi.hoisted(() => new Map<string, unknown>());
vi.mock("idb", () => ({
  openDB: async () => ({
    get: async (_: string, key: string) => structuredClone(rows.get(key)),
    getAllKeys: async () => [...rows.keys()],
    put: async (_: string, value: unknown, key: string) =>
      void rows.set(key, structuredClone(value)),
    delete: async (_: string, key: string) => void rows.delete(key),
    clear: async () => rows.clear(),
  }),
}));

const newKey = () =>
  importKey(
    btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))),
  );
const secret = { diagnosis: "Seasonal allergy" };
const stored = () => [...rows.values()] as Entry[];
let key: CryptoKey;
beforeEach(async () => {
  rows.clear();
  key = await newKey();
});
afterEach(() => {
  vi.useRealTimers();
});

test("round trip with a fresh 12-byte IV every time", async () => {
  const first = await encrypt(key, secret, "a");
  const second = await encrypt(key, secret, "a");
  expect(first.iv).toHaveLength(12);
  expect(first.iv).not.toEqual(second.iv);
  expect(await decrypt(key, first, "a")).toEqual(secret);
});
test("the key cannot be exported", async () => {
  expect(key.extractable).toBe(false);
  await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow();
});
test("rejects tampering, a wrong key and a wrong context", async () => {
  const sealed = await encrypt(key, secret, "a");
  const changed = new Uint8Array(sealed.data.slice(0));
  changed[0] ^= 1;
  await expect(
    decrypt(key, { ...sealed, data: changed.buffer }, "a"),
  ).rejects.toThrow();
  await expect(decrypt(await newKey(), sealed, "a")).rejects.toThrow();
  await expect(decrypt(key, sealed, "b")).rejects.toThrow();
});

test("stores only ciphertext", async () => {
  const cache = await openCache("maya", key);
  await cache.write("portal", secret);
  expect(await cache.read("portal")).toEqual(secret);
  const [entry] = stored();
  expect(new TextDecoder().decode(entry.data)).not.toContain("allergy");
});
test("discards an entry moved to another record", async () => {
  const cache = await openCache("maya", key);
  await cache.write("portal", secret);
  const [entry] = stored();
  rows.clear();
  rows.set(JSON.stringify(["maya", "other"]), entry);
  expect(await cache.read("other")).toBeUndefined();
  expect(rows.size).toBe(0);
});
test("discards an entry whose save time was changed", async () => {
  const cache = await openCache("maya", key);
  await cache.write("portal", secret);
  const [name, entry] = [...rows][0] as [string, Entry];
  rows.set(name, { ...entry, savedAt: entry.savedAt + 1000 });
  expect(await cache.read("portal")).toBeUndefined();
  expect(rows.size).toBe(0);
});
test("discards an entry sealed with another key", async () => {
  await (await openCache("maya", key)).write("portal", secret);
  const other = await openCache("maya", await newKey());
  expect(await other.read("portal")).toBeUndefined();
  expect(rows.size).toBe(0);
});
test("logout empties the cache and blocks late writes", async () => {
  const cache = await openCache("maya", key);
  await cache.write("portal", secret);
  const late = cache.write("portal", secret);
  await clearCache();
  await late;
  await cache.write("portal", secret);
  expect(rows.size).toBe(0);
});
test("a different user removes the previous user's entries", async () => {
  await (await openCache("maya", key)).write("portal", secret);
  await openCache("leo", await newKey());
  expect(rows.size).toBe(0);
});
test("old entries expire", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const cache = await openCache("maya", key);
  await cache.write("portal", secret);
  vi.setSystemTime(Date.now() + maxAge);
  expect(await cache.read("portal")).toBeUndefined();
  await cache.write("portal", secret);
  vi.setSystemTime(Date.now() + maxAge);
  await openCache("maya", key);
  expect(rows.size).toBe(0);
});
