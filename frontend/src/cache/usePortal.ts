import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { cacheKey, portal } from "../shared/api";
import type { Portal } from "../shared/data";
import { importKey } from "./crypto";
import { openCache } from "./store";

// Shows the saved copy first, then replaces it with the API's answer.
// The cache is optional: if it fails, the portal works without it.
export function usePortal(userId: string, roles: string[]) {
  // Roles are part of the ID, so a role change never shows the old view.
  const id = "portal:" + roles.join(",");
  const { data: cache } = useQuery({
    queryKey: ["cache", userId],
    queryFn: async () =>
      openCache(userId, await importKey((await cacheKey()).key)),
    staleTime: Infinity,
    retry: false,
  });
  const saved = useQuery({
    queryKey: ["saved", userId, id],
    queryFn: async () => (await cache!.read<Portal>(id)) ?? null,
    enabled: !!cache,
    // Reading the local copy does not need a connection.
    networkMode: "always",
    staleTime: Infinity,
    retry: false,
  });
  const live = useQuery({
    queryKey: ["portal"],
    queryFn: () => portal(),
    retry: false,
  });
  useEffect(() => {
    if (live.data) void cache?.write(id, live.data).catch(() => {});
  }, [cache, id, live.data]);
  return {
    data: live.data ?? saved.data ?? undefined,
    fromCache: !live.data && !!saved.data,
    isError: live.isError,
    error: live.error,
    refetch: live.refetch,
  };
}
