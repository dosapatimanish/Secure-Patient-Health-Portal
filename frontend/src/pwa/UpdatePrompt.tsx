import { useRegisterSW } from "virtual:pwa-register/react";

// The new version takes over only when the user asks, never mid-task.
export function UpdatePrompt() {
  const {
    needRefresh: [available, setAvailable],
    updateServiceWorker,
  } = useRegisterSW();
  return available ? (
    <div className="banner" role="status">
      A new version is ready.
      <button onClick={() => void updateServiceWorker(true)}>Update</button>
      <button className="quiet" onClick={() => setAvailable(false)}>
        Later
      </button>
    </div>
  ) : null;
}
