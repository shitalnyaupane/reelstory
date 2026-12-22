"use client";

import { useEffect, useState } from "react";

export function useDeferredMount(timeout = 2000) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const done = () => {
      if (!cancelled) setReady(true);
    };
    const supportsIdle = typeof window.requestIdleCallback === "function";
    const id = supportsIdle
      ? window.requestIdleCallback(done, { timeout })
      : window.setTimeout(done, 300);

    return () => {
      cancelled = true;
      if (supportsIdle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [timeout]);

  return ready;
}
