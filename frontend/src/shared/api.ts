import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Portal } from "./data";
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
export async function portal(path = "portal", body?: object): Promise<Portal> {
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
  return response.json();
}
export function useSave() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      portal(path, body),
    onSuccess: (data) => client.setQueryData(["portal"], data),
  });
}
