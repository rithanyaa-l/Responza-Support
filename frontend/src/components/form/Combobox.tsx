import { useEffect, useMemo, useRef, useState } from 'react';
import type { NameCount } from '@/types/api';
import { CHECK_SVG } from './Dropdown';

const CLEAR_SVG = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

function Highlight({ name, q }: { name: string; q: string }) {
  const k = q ? name.toLowerCase().indexOf(q) : -1;
  if (k < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, k)}
      <mark className="mcm">{name.slice(k, k + q.length)}</mark>
      {name.slice(k + q.length)}
    </>
  );
}

interface Props {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: NameCount[];
  kind: 'module' | 'keyword';
  placeholder: string;
  emptyPlaceholder?: string;
  /** Show the "will be added as new" hint (create/edit forms) instead of a plain "no match". */
  allowNew?: boolean;
  clearable?: boolean;
  bad?: boolean;
  disabled?: boolean;
}

/** Text input with a suggestion list (.dd.mc), plus the optional clear (×) button used in the filters. */
export function Combobox({ id, value, onChange, options, kind, placeholder, emptyPlaceholder, allowNew, clearable, bad, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const single = options.length < 1;
  const q = value.trim().toLowerCase();

  const list = useMemo(() => {
    if (showAll || !q) return options;
    return options
      .filter((o) => o.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name));
  }, [options, q, showAll]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  const openList = (all: boolean) => {
    if (single || disabled) return;
    setShowAll(all);
    setActive(-1);
    setOpen(true);
  };
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div className={`dd mc${open ? ' open' : ''}${single ? ' single' : ''}${clearable ? ' hasx' : ''}`} ref={wrap}>
      <input
        id={id}
        ref={input}
        autoComplete="off"
        value={value}
        disabled={disabled}
        className={bad ? 'bad' : undefined}
        placeholder={disabled && emptyPlaceholder ? emptyPlaceholder : placeholder}
        onFocus={() => openList(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) openList(false);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          if (!single) {
            setShowAll(false);
            setOpen(true);
          }
        }}
        onKeyDown={(e) => {
          if (single) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return openList(true);
            if (!list.length) return;
            setActive((k) => (e.key === 'ArrowDown' ? (k + 1) % list.length : k <= 0 ? list.length - 1 : k - 1));
          } else if (e.key === 'Enter' && open && active >= 0 && list[active]) {
            e.preventDefault();
            pick(list[active]!.name);
          } else if (e.key === 'Tab' || e.key === 'Escape') setOpen(false);
        }}
      />
      <button
        type="button"
        className="mcb"
        tabIndex={-1}
        aria-label="Show existing options"
        onClick={(e) => {
          e.stopPropagation();
          if (open) setOpen(false);
          else {
            input.current?.focus();
            openList(true);
          }
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className="ddm" role="listbox" hidden={!open} onMouseDown={(e) => e.preventDefault()}>
        {list.length ? (
          list.map((o, i) => {
            const on = o.name.toLowerCase() === q;
            return (
              <div
                key={o.name}
                className={`ddo${on ? ' sel' : ''}${i === active ? ' act' : ''}`}
                role="option"
                aria-selected={on}
                onClick={(e) => {
                  e.stopPropagation();
                  pick(o.name);
                }}
              >
                <span className="mct">
                  <Highlight name={o.name} q={showAll ? '' : q} /> <span className="mcc">({o.count})</span>
                </span>
                {on && CHECK_SVG}
              </div>
            );
          })
        ) : (
          <div className="mcnone">
            No matching {kind}s{allowNew ? ` – "${value.trim()}" will be added as new` : ''}
          </div>
        )}
      </div>
      {clearable && (
        <button
          type="button"
          className="xclr"
          title="Clear"
          aria-label="Clear"
          hidden={!value || disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
            setOpen(false);
            input.current?.focus();
          }}
        >
          {CLEAR_SVG}
        </button>
      )}
    </div>
  );
}

/** Plain search input with the same clear (×) button (used by the title filter). */
export function ClearableInput({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="xw hasx">
      <input id={id} ref={input} type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      <button
        type="button"
        className="xclr"
        title="Clear"
        aria-label="Clear"
        hidden={!value}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          onChange('');
          input.current?.focus();
        }}
      >
        {CLEAR_SVG}
      </button>
    </div>
  );
}
