"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};

/**
 * Keeps the screen on while the page is open (e.g. while shopping) and says so. Browsers drop
 * the lock when the tab is hidden, so it is taken again on return.
 */
export function KeepScreenOn() {
  const supported = useSyncExternalStore(subscribeNothing, () => "wakeLock" in navigator, () => false);
  const [state, setState] = useState<"pending" | "active" | "failed">("pending");

  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          void lock.release();
          return;
        }
        setState("active");
        lock.addEventListener("release", () => {
          if (!cancelled && document.visibilityState === "visible") setState("failed");
        });
      } catch {
        if (!cancelled) setState("failed");
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void lock?.release();
    };
  }, []);

  if (!supported || state === "pending") return null;
  return (
    <p className="keep-awake small muted" role="status">
      {state === "active" ? "Bildschirm bleibt an, solange die Liste offen ist." : "Bildschirm kann ausgehen."}
    </p>
  );
}
