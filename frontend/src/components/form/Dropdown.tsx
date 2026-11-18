import { useEffect, useRef, useState } from 'react';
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
  const wrap = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const step = (dir: 1 | -1) => {
    const i = options.findIndex((o) => o.value === value);
    const next = options[Math.max(0, Math.min(options.length - 1, i + dir))];
    if (next) onChange(next.value);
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
          type="button"
          className={`ddb${!current ? ' ph' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              step(e.key === 'ArrowDown' ? 1 : -1);
            }
          }}
        >
          <span className="ddt">
            <Tx>{current ? current.label : (placeholder ?? '')}</Tx>
          </span>
          {CHEVRON_SVG}
        </button>
        <div className="ddm" role="listbox" hidden={!open}>
          {options.map((o) => (
            <div
              key={o.value}
              className={`ddo${o.value === value ? ' sel' : ''}`}
              role="option"
              aria-selected={o.value === value}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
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
