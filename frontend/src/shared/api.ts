import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Portal } from "./data";
import { importKey } from "../cache/crypto";
import { readClaims } from "../auth/session";
import { PayloadError, seal, unseal, type PayloadKey } from "./envelope";
export interface Auth {
  token: () => string | undefined;
  renew: () => Promise<string | undefined>;
  expire: () => void;
}
let auth: Auth = {
  token: () => undefined,
  renew: async () => undefined,
  expire: () => {},
};
export function setAuth(next: Auth) {
  auth = next;
}
// Sends with the current token and returns the parsed JSON body.
async function request(path: string, body?: object): Promise<unknown> {
  const send = (token?: string) =>
    fetch(location.origin + "/api/" + path, {
      method: body ? "PATCH" : "GET",
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        ...(token && { Authorization: "Bearer " + token }),
      },
      body: body && JSON.stringify(body),
    });
  let response = await send(auth.token());
  if (response.status === 401) {
    // Renew once and retry. If the API still refuses, end the session.
    const fresh = await auth.renew().catch(() => undefined);
    if (fresh) response = await send(fresh);
    if (response.status === 401) auth.expire();
  }
  if (!response.ok) throw Error("Request failed");
  return response.json().catch(() => {
    throw new PayloadError();
  });
}
const currentUser = () => readClaims(auth.token())?.sub ?? "";

export const cacheKey = () => request("cache-key") as Promise<{ key: string }>;

// The payload key arrives over HTTPS and is held only in memory.
let held: { user: string; key: Promise<PayloadKey> } | undefined;
export function forgetPayloadKey() {
  held = undefined;
}
function payloadKey(user: string) {
  if (held?.user !== user) {
    const key = (async () => {
      const issued = (await request("payload-key")) as {
        kid: string;
        key: string;
      };
      return { kid: issued.kid, key: await importKey(issued.key) };
    })();
    held = { user, key };
    key.catch(forgetPayloadKey);
  }
  return held.key;
}

// Every sensitive body is sealed and opened here, so screens never see it.
export async function portal(path = "portal", body?: object): Promise<Portal> {
  const user = currentUser();
  const key = await payloadKey(user);
  const method = body ? "PATCH" : "GET";
  const sealed =
    body &&
    (await seal(key, body, { direction: "request", method, path, user }));
  try {
    return await unseal<Portal>(key, await request(path, sealed), {
      direction: "response",
      method,
      path,
      user,
    });
  } catch (error) {
    // The key may be out of date: fetch a new one on the next attempt.
    if (error instanceof PayloadError) forgetPayloadKey();
    throw error;
  }
}
export function useSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      portal(path, body),
    onSuccess: (data) => client.setQueryData(["portal"], data),
  });
}
