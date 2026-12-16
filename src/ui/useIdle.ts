import { useCallback, useEffect, useRef, useState } from 'react';

const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'] as const;

/** Returns [hidden, reveal]. Hides after `ms` without user activity while `active`. */
export function useIdle(ms: number, active: boolean): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHidden(true), ms);
  }, [ms]);

  useEffect(() => {
    // While no client is open nothing is hidden (the return value is gated on
    // `active`), and a client can only be closed while its data is visible.
    if (!active) {
      window.clearTimeout(timer.current);
      return;
    }
    arm();
    const onActivity = () => {
      if (!document.hidden) arm();
    };
    for (const e of EVENTS) window.addEventListener(e, onActivity, { passive: true, capture: true });
    return () => {
      window.clearTimeout(timer.current);
      for (const e of EVENTS) window.removeEventListener(e, onActivity, { capture: true });
    };
  }, [active, arm]);

  const reveal = useCallback(() => {
    setHidden(false);
    arm();
  }, [arm]);
  return [hidden && active, reveal];
}
