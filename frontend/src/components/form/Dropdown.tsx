import { useEffect, useRef, useState, type RefObject } from 'react';
import { Tx } from '../Icon';

export const CHECK_SVG = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12l5 5L20 7" />
  </svg>
);
export const CHEVRON_SVG = (
  <svg className="ddc" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export interface Option {
  value: string;
  label: string;
}

/** Opens the menu upwards when there is not enough room below it (e.g. near the bottom of a popup). */
export function useFlipUp(open: boolean, wrap: RefObject<HTMLElement | null>) {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!open || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setUp(below < 260 && r.top > below);
  }, [open, wrap]);
  return up;
}

/** Closes when the user presses anywhere outside `wrap` (capture phase, so other dropdowns cannot swallow it). */
export function useOutsideClose(open: boolean, wrap: RefObject<HTMLElement | null>, close: () => void) {
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) fn.current();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open, wrap]);
}

interface Props {
  id?: string;
  value: string;
  options: Option[];
  placeholder?: string;
  onChange: (v: string) => void;
  bad?: boolean;
  disabled?: boolean;
}

/**
 * The styled select used across the page (.dd/.ddb/.ddm). A hidden native <select> is kept
 * before it so labels and the `select.bad + .dd` error style from the original CSS still apply.
 */
export function Dropdown({ id, value, options, placeholder, onChange, bad, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value);
  const up = useFlipUp(open, wrap);
  useOutsideClose(open, wrap, () => setOpen(false));

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
    button.current?.focus();
  };

  return (
    <>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={bad ? 'bad' : undefined} style={{ display: 'none' }} disabled={disabled}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <div className={`dd${open ? ' open' : ''}`} ref={wrap}>
        <button
          ref={button}
          type="button"
          className={`ddb${!current ? ' ph' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={id ? undefined : current?.label ?? placeholder}
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : show())}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || e.key === 'Tab') {
              // Escape closes only the menu, not the popup the dropdown sits in.
              if (open && e.key === 'Escape') e.stopPropagation();
              setOpen(false);
              return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!open) return show();
              setActive((k) => (e.key === 'ArrowDown' ? Math.min(options.length - 1, k + 1) : Math.max(0, k - 1)));
            } else if ((e.key === 'Enter' || e.key === ' ') && open && options[active]) {
              e.preventDefault();
              choose(options[active]!.value);
            }
          }}
        >
          <span className="ddt">
            <Tx>{current ? current.label : (placeholder ?? '')}</Tx>
          </span>
          {CHEVRON_SVG}
        </button>
        <div className={`ddm${up ? ' up' : ''}`} role="listbox" hidden={!open}>
          {options.map((o, i) => (
            <div
              key={o.value}
              className={`ddo${o.value === value ? ' sel' : ''}${i === active ? ' act' : ''}`}
              role="option"
              aria-selected={o.value === value}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o.value)}
            >
              <span className="ddl">
                <Tx>{o.label}</Tx>
              </span>
              {o.value === value && CHECK_SVG}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
