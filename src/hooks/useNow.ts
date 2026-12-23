import { useEffect, useState } from "react";

// Current time in ms, refreshed every `intervalMs` while `active` is true.
export const useNow = (intervalMs: number, active = true): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);

  return now;
};
