import { useCallback, useEffect, useRef, useState } from 'react';

export interface Shot {
  file: File;
  url: string;
  text: string;
  status: 'reading' | 'done' | 'fail';
  pct: number;
  tok: number;
}

/** Holds the attached screenshot and reads its text in the browser with Tesseract (loaded on demand). */
export function useScreenshot(onWarn: (m: string) => void, onAdded: () => void) {
  const [shot, setShot] = useState<Shot | null>(null);
  const current = useRef<Shot | null>(null);
  current.current = shot;

  useEffect(() => () => {
    if (current.current) URL.revokeObjectURL(current.current.url);
  }, []);

  const clear = useCallback(() => {
    setShot((s) => {
      if (s) URL.revokeObjectURL(s.url);
      return null;
    });
  }, []);

  const set = useCallback(
    (f: File | null | undefined) => {
      if (!f) return;
      if (!/^image\//.test(f.type)) return onWarn('Please choose an image file');
      if (f.size > 10 * 1024 * 1024) return onWarn('Image is too large (max 10 MB)');
      const tok = Date.now();
      setShot((s) => {
        if (s) URL.revokeObjectURL(s.url);
        return { file: f, url: URL.createObjectURL(f), text: '', status: 'reading', pct: 0, tok };
      });
      onAdded();
      const same = (s: Shot | null) => s && s.tok === tok;
      import('tesseract.js')
        .then(({ default: Tesseract }) =>
          Tesseract.recognize(f, 'eng', {
            logger: (m: { status: string; progress: number }) => {
              if (m.status === 'recognizing text') {
                setShot((s) => (same(s) ? { ...s!, pct: Math.round((m.progress || 0) * 100) } : s));
              }
            },
          }),
        )
        .then((r) => {
          const text = String(r?.data?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 3000);
          setShot((s) => (same(s) ? { ...s!, text, status: 'done' } : s));
        })
        .catch(() => setShot((s) => (same(s) ? { ...s!, status: 'fail' } : s)));
    },
    [onWarn, onAdded],
  );

  return { shot, set, clear };
}
