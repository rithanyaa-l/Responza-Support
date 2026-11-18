import { forwardRef, useImperativeHandle, useRef, useState } from 'react';

export interface TagInputHandle {
  /** Adds whatever is still typed in the box and returns the full tag list. */
  commit: () => string[];
}

interface Props {
  id: string;
  boxId: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  bad?: boolean;
}

/** Keyword chips (.tagbox): Enter or comma adds, Backspace on empty removes the last, × removes one. */
export const TagInput = forwardRef<TagInputHandle, Props>(function TagInput({ id, boxId, tags, onChange, bad }, ref) {
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const add = (raw: string, list = tags) => {
    const v = raw.trim().replace(/,+$/, '').trim();
    setDraft('');
    if (v && !list.some((x) => x.toLowerCase() === v.toLowerCase())) {
      const next = [...list, v];
      onChange(next);
      return next;
    }
    return list;
  };

  useImperativeHandle(ref, () => ({ commit: () => add(draft) }));

  return (
    <div
      className={`tagbox${bad ? ' bad' : ''}`}
      id={boxId}
      onClick={(e) => {
        const b = (e.target as HTMLElement).closest('button[data-i]');
        if (b) onChange(tags.filter((_, i) => i !== Number((b as HTMLElement).dataset.i)));
        else input.current?.focus();
      }}
    >
      {tags.map((k, i) => (
        <span key={k} className="chip x xchip">
          {k}
          <button type="button" data-i={i} aria-label="Remove tag">
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        ref={input}
        placeholder="Add a tag…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => add(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && tags.length) onChange(tags.slice(0, -1));
        }}
      />
    </div>
  );
});
