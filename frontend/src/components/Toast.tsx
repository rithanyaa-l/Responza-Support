import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Tx } from './Icon';

type Kind = 'ok' | 'warn';
interface ToastState {
  id: number;
  msg: string;
  kind: Kind;
  action?: { label: string; run: () => void };
}
interface ToastApi {
  toast: (msg: string, kind?: Kind) => void;
  toastAction: (msg: string, label: string, run: () => void) => void;
}

const Ctx = createContext<ToastApi | null>(null);

const FRIENDLY: Record<string, string> = {
  'Template saved': 'Template saved successfully',
  'Template updated': 'Template updated successfully',
};
const looksLikeWarning = (m: string) => /required|nothing|could not|failed|no valid|enter |cannot|can only|not /i.test(m);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<ToastState | null>(null);
  const [show, setShow] = useState(false);
  const timer = useRef<number>();

  const open = useCallback((next: Omit<ToastState, 'id'>, ms: number) => {
    window.clearTimeout(timer.current);
    setShow(false);
    setT({ ...next, id: Date.now() });
    requestAnimationFrame(() => setShow(true));
    timer.current = window.setTimeout(() => setShow(false), ms);
  }, []);

  const api: ToastApi = {
    toast: useCallback(
      (msg, kind) => {
        const m = FRIENDLY[msg] ?? msg;
        open({ msg: m, kind: kind ?? (looksLikeWarning(m) ? 'warn' : 'ok') }, 2800);
      },
      [open],
    ),
    toastAction: useCallback((msg, label, run) => open({ msg, kind: 'ok', action: { label, run } }, 8000), [open]),
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        className={`toast ${t?.kind ?? 'ok'}${t?.action ? ' act' : ''}${show ? ' show' : ''}`}
        id="toast"
        role="status"
        aria-live="polite"
      >
        {t?.action ? (
          <>
            <span>
              <Tx>{`✓  ${t.msg}`}</Tx>
            </span>
            <button
              type="button"
              className="tundo"
              onClick={() => {
                window.clearTimeout(timer.current);
                setShow(false);
                t.action!.run();
              }}
            >
              {t.action.label}
            </button>
          </>
        ) : t ? (
          <Tx>{`${t.kind === 'ok' ? '✔  ' : '⚠  '}${t.msg}`}</Tx>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast must be used inside ToastProvider');
  return c;
}
