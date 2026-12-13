import { useEffect, useRef } from "react";
export const idleLimit = 15 * 60 * 1000;
// A timestamp shared by all tabs, so activity in one keeps the others signed in.
const key = "haven:last-activity";
export const lastActivity = () => Number(localStorage.getItem(key));
export function useIdleTimeout(onIdle: () => void, limit = idleLimit) {
  const callback = useRef(onIdle);
  callback.current = onIdle;
  useEffect(() => {
    let done = false;
    let written = 0;
    const write = () => {
      written = Date.now();
      localStorage.setItem(key, String(written));
    };
    const expired = () => {
      if (!done && Date.now() - lastActivity() >= limit) {
        done = true;
        callback.current();
      }
      return done;
    };
    // Check before recording, so waking a sleeping tab cannot revive it.
    const touch = () => {
      if (!expired() && Date.now() - written > 1000) write();
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll"];
    write();
    events.forEach((name) => addEventListener(name, touch, true));
    document.addEventListener("visibilitychange", expired);
    const timer = setInterval(expired, 5000);
    return () => {
      events.forEach((name) => removeEventListener(name, touch, true));
      document.removeEventListener("visibilitychange", expired);
      clearInterval(timer);
    };
  }, [limit]);
}
