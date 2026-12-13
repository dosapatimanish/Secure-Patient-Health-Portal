import { useOnline } from "./useOnline";

export function OfflineNotice() {
  return useOnline() ? null : (
    <p className="banner" role="status">
      You’re offline. Changes can’t be saved until you reconnect.
    </p>
  );
}
