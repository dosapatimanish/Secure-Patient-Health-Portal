import { openDB, type IDBPDatabase } from "idb";
import { decrypt, encrypt, type Sealed } from "./crypto";

export const maxAge = 8 * 60 * 60 * 1000;
export interface Entry extends Sealed {
  user: string;
  savedAt: number;
}
export interface Cache {
  read: <T>(id: string) => Promise<T | undefined>;
  write: (id: string, value: unknown) => Promise<void>;
}

let handle: Promise<IDBPDatabase> | undefined;
const database = () =>
  (handle ??= openDB("haven-cache", 1, {
    upgrade: (db) => {
      db.createObjectStore("entries");
    },
  }));
// Raised on every clear, so a cache opened before it can no longer write.
let epoch = 0;

export async function clearCache() {
  epoch++;
  await (await database()).clear("entries");
}

const expired = (entry: Entry) => Date.now() - entry.savedAt >= maxAge;

export async function openCache(user: string, key: CryptoKey): Promise<Cache> {
  const opened = epoch;
  const db = await database();
  // Drop anything left by another user, and anything too old.
  for (const name of await db.getAllKeys("entries")) {
    const entry: Entry | undefined = await db.get("entries", name);
    if (entry && (entry.user !== user || expired(entry)))
      await db.delete("entries", name);
  }
  const nameOf = (id: string) => JSON.stringify([user, id]);
  // Ties each ciphertext to its owner, record and age.
  const contextOf = (id: string, savedAt: number) =>
    JSON.stringify([user, id, savedAt]);
  return {
    async read<T>(id: string) {
      const entry: Entry | undefined = await db.get("entries", nameOf(id));
      if (!entry) return undefined;
      try {
        if (!expired(entry))
          return await decrypt<T>(key, entry, contextOf(id, entry.savedAt));
      } catch {
        // Tampered with, moved, or sealed with another key.
      }
      await db.delete("entries", nameOf(id));
      return undefined;
    },
    async write(id, value) {
      const savedAt = Date.now();
      const sealed = await encrypt(key, value, contextOf(id, savedAt));
      if (opened !== epoch) return;
      await db.put("entries", { user, savedAt, ...sealed }, nameOf(id));
    },
  };
}
