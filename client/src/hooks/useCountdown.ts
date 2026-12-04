import { useEffect, useState } from 'react';

/**
 * Remaining milliseconds until a *server* timestamp.
 * `clockOffset` = serverNow - Date.now() measured when the state arrived,
 * so every device shows the same countdown even if its clock is wrong.
 */
export function useCountdown(endsAt: number | null, clockOffset: number): number {
  const compute = () => (endsAt === null ? 0 : Math.max(0, endsAt - (Date.now() + clockOffset)));
  const [remaining, setRemaining] = useState(compute);

  useEffect(() => {
    setRemaining(compute());
    if (endsAt === null) return;
    const id = setInterval(() => setRemaining(compute()), 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, clockOffset]);

  return remaining;
}
