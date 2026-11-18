import { useEffect, useRef, useState } from 'react';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animates a number from its previous value (ease-out, 850 ms), as the original stat tiles did. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(reduceMotion() ? value : 0);
  const from = useRef(shown);

  useEffect(() => {
    if (reduceMotion()) return setShown(value);
    const start = from.current;
    let t0: number | null = null;
    let raf = 0;
    const step = (ts: number) => {
      t0 ??= ts;
      const k = Math.min(1, (ts - t0) / 850);
      const v = Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3)));
      setShown(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{shown}</>;
}
