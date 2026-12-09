import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { templatesApi } from '@/api/endpoints';
import { useCan } from '@/auth/useCan';
import { CountUp } from '@/components/CountUp';
import { ClearableInput, Combobox } from '@/components/form/Combobox';
import { Dropdown } from '@/components/form/Dropdown';
import { Tx } from '@/components/Icon';
import { ConfirmDialog } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { copyText, saveBlob } from '@/lib/clipboard';
import { copyBoth } from '@/lib/text';
import { useDebounced } from '@/lib/useDebounced';
import type { Template, TemplateFilters, TemplateSummary } from '@/types/api';
import { EditTemplateModal } from './EditTemplateModal';
import { useInvalidateTemplates, useTemplateList } from './hooks';
import { readTemplateFile } from './importFile';
import { ShareModal } from './ShareModal';
import { TemplateCard, type CardAction } from './TemplateCard';

const SORT_OPTIONS = [
  { value: 'new', label: 'Newest' },
  { value: 'az', label: 'A–Z' },
  { value: 'sev', label: 'Severity' },
  { value: 'use', label: 'Most used' },
];
const TYPE_PILLS = [
  ['all', 'All templates'],
  ['text', '📝 Text template'],
] as const;
const DEFAULT_FILTERS: TemplateFilters = { title: '', module: '', keyword: '', type: 'all', starred: false, sort: 'new' };

const IMPORT_SVG = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M17 8l-5-5-5 5" />
    <path d="M12 3v12" />
  </svg>
);

const lineHeight = (el: Element) => parseFloat(getComputedStyle(el).lineHeight) || 19;

export function SavedTemplates({ summary }: { summary: TemplateSummary | undefined }) {
  const { toast, toastAction } = useToast();
  const invalidate = useInvalidateTemplates();

  const [filters, setFilters] = useState<TemplateFilters>(DEFAULT_FILTERS);
  const [moduleText, setModuleText] = useState('');
  const debounced = useDebounced(filters, 250);
  const { data, isLoading, isError, error } = useTemplateList(debounced);
  const items = useMemo(() => data?.items ?? [], [data]);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Template | null>(null);
  const [sharing, setSharing] = useState<Template[] | null>(null);
  const [confirm, setConfirm] = useState<{ ids: string[]; title: string; message: string } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { can, canDeleteTemplate: canDelete } = useCan();
  const canImport = can('templates.import');
  const canExport = can('templates.export');
  const canDeleteSome = can('templates.delete_own') || can('templates.delete_any');
  const total = summary?.stats.templates ?? 0;
  const filtered = !!(filters.title || filters.module || filters.keyword || filters.starred || filters.type !== 'all');
  const set = (p: Partial<TemplateFilters>) => setFilters((f) => ({ ...f, ...p }));

  // Drop selections that are no longer visible after a filter change or delete.
  useEffect(() => {
    setPicked((p) => {
      const ids = new Set(items.map((t) => t.id));
      const next = new Set([...p].filter((id) => ids.has(id)));
      return next.size === p.size ? p : next;
    });
  }, [items]);

  // Mark cards whose text overflows so "Read more" only shows when it is useful.
  useLayoutEffect(() => {
    listRef.current?.querySelectorAll<HTMLElement>('.t').forEach((c) => {
      const p = c.querySelector<HTMLElement>('.pre');
      const l = c.querySelector<HTMLElement>('.rm');
      if (!p || !l) return;
      const ov = p.classList.contains('parts')
        ? [...p.querySelectorAll<HTMLElement>('.pt')].some((x) => x.scrollHeight > x.clientHeight + 1)
        : p.scrollHeight > lineHeight(p) * 4 + 1;
      p.classList.toggle('ov', ov);
      if (!c.classList.contains('open')) l.hidden = !ov;
    });
    listRef.current?.querySelectorAll<HTMLElement>('.mt').forEach((m) => {
      m.title = m.scrollWidth > m.clientWidth + 1 ? (m.textContent ?? '') : '';
    });
  }, [items, openIds]);

  // Cards rise into view the first time they appear (skipped with reduced motion).
  const seen = useRef(new Set<string>());
  useEffect(() => seen.current.clear(), [debounced.type, debounced.module, debounced.keyword, debounced.title, debounced.starred, debounced.sort]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    let n = 0;
    const io = new IntersectionObserver(
      (es) => {
        n = 0;
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          (e.target as HTMLElement).style.transitionDelay = `${Math.min(n++, 8) * 45}ms`;
          e.target.classList.add('rv-in');
        });
      },
      { rootMargin: '0px 0px -5% 0px', threshold: 0.05 },
    );
    listRef.current?.querySelectorAll<HTMLElement>('.t').forEach((el) => {
      const id = el.dataset.id!;
      if (seen.current.has(id)) return;
      seen.current.add(id);
      el.classList.add('rv');
      io.observe(el);
    });
    return () => io.disconnect();
  }, [items]);

  /** "Read more" opens or closes every card in the same row, with the original height animation. */
  const toggleRow = useCallback((card: HTMLElement) => {
    const top = card.offsetTop;
    const open = !card.classList.contains('open');
    const row = [...(listRef.current?.querySelectorAll<HTMLElement>('.t') ?? [])].filter(
      (c) => c.querySelector('.pre') && Math.abs(c.offsetTop - top) < 8,
    );
    row.forEach((c) => {
      const p = c.querySelector<HTMLElement>('.pre')!;
      const closedH = lineHeight(p) * 4;
      p.style.maxHeight = `${p.getBoundingClientRect().height}px`;
      void p.offsetHeight;
      p.style.maxHeight = open ? `${p.scrollHeight}px` : `${closedH}px`;
      window.setTimeout(() => (p.style.maxHeight = ''), 450);
    });
    setOpenIds((s) => {
      const n = new Set(s);
      row.forEach((c) => (open ? n.add(c.dataset.id!) : n.delete(c.dataset.id!)));
      return n;
    });
  }, []);

  const onAction = useCallback(
    async (a: CardAction, t: Template, el: HTMLElement) => {
      try {
        if (a === 'star') {
          const r = await templatesApi.star(t.id);
          await invalidate();
          toast(r.starred ? 'Template starred' : 'Star removed');
        } else if (a === 'copy') {
          const ok = await copyText(copyBoth(t.customerReply, t.debugNotes));
          toast(ok ? 'Template copied (No Problem + Debug)!' : 'Press Ctrl+C to copy');
          await templatesApi.use(t.id);
          await invalidate();
        } else if (a === 'share') setSharing([t]);
        else if (a === 'edit') setEditing(t);
        else if (a === 'view') toggleRow(el.closest('.t') as HTMLElement);
        else if (a === 'del')
          setConfirm({ ids: [t.id], title: '🗑 Delete this template?', message: `“${t.title || 'Untitled template'}” will be deleted permanently. You can undo this right after.` });
      } catch (e) {
        toast((e as Error).message, 'warn');
      }
    },
    [invalidate, toast, toggleRow],
  );

  const onPick = useCallback((id: string, on: boolean) => {
    setPicked((p) => {
      const n = new Set(p);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  }, []);

  const chosen = items.filter((t) => picked.has(t.id));
  const allPicked = items.length > 0 && chosen.length === items.length;

  const doDelete = async (ids: string[]) => {
    setConfirm(null);
    try {
      await templatesApi.bulkDelete(ids);
      setPicked(new Set());
      await invalidate();
      const w = ids.length === 1 ? 'Template' : `${ids.length} templates`;
      toastAction(`${w} deleted`, 'Undo', async () => {
        await templatesApi.restore(ids);
        await invalidate();
        toast(`${w} restored`);
      });
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  const doExport = async (format: 'json' | 'csv') => {
    if (!chosen.length) return toast('Select templates first', 'warn');
    try {
      const res = await templatesApi.export(chosen.map((t) => t.id), format);
      saveBlob(await res.blob(), `support-templates-${new Date().toISOString().slice(0, 10)}.${format}`);
      toast(`Export ready: ${chosen.length} template${chosen.length > 1 ? 's' : ''}`);
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const rows = await readTemplateFile(file);
      const r = await templatesApi.import(rows);
      await invalidate();
      if (!r.imported) return toast(`All ${r.duplicates} template${r.duplicates > 1 ? 's are' : ' is'} already saved, so nothing was imported`, 'warn');
      toastAction(
        `${r.imported} template${r.imported > 1 ? 's' : ''} imported${r.duplicates ? `, ${r.duplicates} duplicate${r.duplicates > 1 ? 's' : ''} skipped` : ''}`,
        'Undo',
        async () => {
          await templatesApi.bulkDelete(r.ids);
          await invalidate();
          toast('Import undone');
        },
      );
    } catch (e) {
      toast(e instanceof SyntaxError ? 'Import failed – please check the file format' : (e as Error).message, 'warn');
    }
  };

  const clearAll = () => {
    setFilters((f) => ({ ...DEFAULT_FILTERS, sort: f.sort }));
    setModuleText('');
  };
  const applyModule = (v: string) => {
    setModuleText(v);
    set({ module: v.trim().toLowerCase() === 'no module' ? '__none' : v.trim() });
  };

  const stats = summary?.stats;
  const statTiles: [number, string][] = [
    [stats?.templates ?? 0, 'Templates'],
    [stats?.modules ?? 0, 'Modules'],
    [stats?.keywords ?? 0, 'Keywords'],
    [stats?.starred ?? 0, 'Starred'],
  ];
  const coverage = summary?.coverage ?? [];
  const gaps = coverage.filter((r) => r.gap).length;

  return (
    <section id="sec-list">
      <div className="bar">
        <h2>
          <span id="svl">
            <Tx>{`📄 Saved ${total === 1 ? 'template' : 'templates'}`}</Tx>
          </span>
          <small id="cnt">({data?.total ?? 0})</small>
        </h2>
        <div className="tpills">
          {TYPE_PILLS.map(([k, n]) => (
            <button key={k} className={`tp ${filters.type === k ? 'on' : ''}`} data-ty={k} onClick={() => set({ type: k })}>
              <Tx>{k === 'all' && total === 1 ? 'Template' : n}</Tx>
              <span>{summary?.typeCounts[k] ?? 0}</span>
            </button>
          ))}
        </div>
        {canImport && (
          <>
            <button id="imp" className="ibtn" title="Import templates from a JSON or CSV file" aria-label="Import templates from a file" onClick={() => fileRef.current?.click()}>
              {IMPORT_SVG}
            </button>
            <input
              ref={fileRef}
              type="file"
              id="impf"
              accept=".json,.csv,application/json,text/csv"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                void doImport(f);
              }}
            />
          </>
        )}
      </div>

      <div className="stats in" id="stats">
        {statTiles.map(([n, l]) => (
          <div className="stat enter-once" key={l}>
            <b>
              <CountUp value={n} />
            </b>
            <span>{n === 1 ? l.replace(/s$/, '') : l}</span>
          </div>
        ))}
      </div>

      <div className="card fcard enter-once">
        <div className="fhead">
          <h3>
            <Tx>🔎 Filter templates</Tx>
          </h3>
          <div className="fbtn">
            <div className="srt">
              <span>Sort by</span>
              <Dropdown id="so" value={filters.sort} options={SORT_OPTIONS} onChange={(v) => set({ sort: v as TemplateFilters['sort'] })} />
            </div>
            <button id="fs" className={filters.starred ? 'p' : ''} onClick={() => set({ starred: !filters.starred })}>
              <Tx>{`${filters.starred ? '★' : '☆'} Starred only`}</Tx>
            </button>
            <button id="fc" aria-label="Clear all filters" hidden={!filtered} onClick={clearAll}>
              <Tx>✕ Clear</Tx>
            </button>
          </div>
        </div>
        <div className="fgrid">
          <div>
            <label htmlFor="fm">Filter by module name</label>
            <Combobox
              id="fm"
              kind="module"
              clearable
              value={moduleText}
              onChange={applyModule}
              options={summary?.modules ?? []}
              placeholder="Type or select a module…"
              emptyPlaceholder="No modules added yet"
              disabled={!summary?.modules.length}
            />
          </div>
          <div>
            <label htmlFor="fk">Filter by keyword</label>
            <Combobox
              id="fk"
              kind="keyword"
              clearable
              value={filters.keyword}
              onChange={(v) => set({ keyword: v })}
              options={summary?.keywords ?? []}
              placeholder="Type or select a keyword…"
              emptyPlaceholder="No keywords added yet"
              disabled={!summary?.keywords.length}
            />
          </div>
          <div>
            <label htmlFor="sq">Filter by template title</label>
            <ClearableInput id="sq" value={filters.title} onChange={(v) => set({ title: v })} placeholder="Type a title…" />
          </div>
        </div>
      </div>

      <div className="bulk" id="bulk" hidden={!total}>
        <label className="sa">
          <input
            type="checkbox"
            id="selall"
            className="chk"
            checked={allPicked}
            ref={(el) => {
              if (el) el.indeterminate = chosen.length > 0 && !allPicked;
            }}
            onChange={(e) => setPicked(e.target.checked ? new Set(items.map((t) => t.id)) : new Set())}
          />
          <span>Select all</span>
        </label>
        <span id="selinfo" className="mut">
          {chosen.length ? `${chosen.length} selected` : ''}
        </span>
        <div className="bacts" id="bacts" hidden={!chosen.length}>
          <button className="sm" onClick={() => setSharing(chosen)}>
            <Tx>🔗 Share</Tx>
          </button>
          {canExport && (
            <>
              <button className="sm" onClick={() => doExport('json')}>
                <Tx>⬇ Export JSON</Tx>
              </button>
              <button className="sm" onClick={() => doExport('csv')}>
                <Tx>⬇ Export CSV</Tx>
              </button>
            </>
          )}
          <button
            hidden={!canDeleteSome}
            className="sm d"
            onClick={() => {
              const blocked = chosen.filter((t) => !canDelete(t));
              if (blocked.length) return toast('You can only delete templates you created. Ask your admin to delete the others.', 'warn');
              setConfirm({
                ids: chosen.map((t) => t.id),
                title: `🗑 Delete ${chosen.length} template${chosen.length > 1 ? 's' : ''}?`,
                message: `${chosen.length} template${chosen.length > 1 ? 's' : ''} will be deleted permanently. You can undo this right after.`,
              });
            }}
          >
            <Tx>🗑 Delete</Tx>
          </button>
          <button className="sm" onClick={() => setPicked(new Set())}>
            Clear
          </button>
        </div>
      </div>

      <div className="list" id="list" ref={listRef}>
        {isError ? (
          <div className="empty nodata">
            <div className="ndi">⚠</div>
            <h3>Could not load templates</h3>
            <p>{(error as Error).message}</p>
          </div>
        ) : isLoading ? (
          <div className="empty nodata">
            <p className="mut">Loading templates…</p>
          </div>
        ) : items.length ? (
          items.map((t) => (
            <TemplateCard key={t.id} t={t} open={openIds.has(t.id)} picked={picked.has(t.id)} canDelete={canDelete(t)} canEdit={can('templates.edit')} onAction={onAction} onPick={onPick} />
          ))
        ) : (
          <div className="empty nodata">
            <div className="ndi">
              <Tx>{total ? '🔍' : '📭'}</Tx>
            </div>
            <h3>{total ? 'No matching templates' : 'No templates yet'}</h3>
            <p>{total ? 'Try changing or clearing the filters.' : 'Create your first support template or import one from a file.'}</p>
            <div className="acts" style={{ justifyContent: 'center' }}>
              {total ? (
                <button className="p sm" onClick={clearAll}>
                  <Tx>✕ Clear filters</Tx>
                </button>
              ) : (
                <>
                  {can('templates.create') && (
                    <button
                      className="p sm"
                      onClick={() => {
                        const x = document.getElementById('nmod');
                        x?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        setTimeout(() => x?.focus(), 350);
                      }}
                    >
                      <Tx>➕ Create template</Tx>
                    </button>
                  )}
                  {canImport && (
                    <button className="sm" onClick={() => fileRef.current?.click()}>
                      <Tx>📥 Import from file</Tx>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <details className="card cov" id="cov">
        <summary id="covs">
          <Tx>📊 Module coverage </Tx>
          <span className={`cvb ${gaps ? 'warn' : 'ok'}`}>
            <Tx>
              {!coverage.length
                ? 'No modules yet'
                : gaps
                  ? `⚠ ${gaps} of ${coverage.length} module${coverage.length > 1 ? 's have' : ' has'} no High or Critical template`
                  : `✔ All ${coverage.length} module${coverage.length > 1 ? 's' : ''} have High or Critical coverage`}
            </Tx>
          </span>
        </summary>
        <div id="covb">
          {coverage.length ? (
            <table className="cvt">
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Low</th>
                  <th>Medium</th>
                  <th>High</th>
                  <th>Critical</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {coverage.map((r) => (
                  <tr
                    key={r.module}
                    className="cr"
                    title="Click to filter by this module"
                    onClick={() => {
                      applyModule(r.module);
                      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                  >
                    <td>
                      <b>{r.module}</b>
                    </td>
                    {(['Low', 'Medium', 'High', 'Critical'] as const).map((s) => (
                      <td key={s}>{r.counts[s] || <span className="z">0</span>}</td>
                    ))}
                    <td className={r.gap ? 'gap' : 'okc'}>
                      <Tx>{r.gap ? '⚠ Gap – add High/Critical' : '✔ Covered'}</Tx>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mut" style={{ margin: 0 }}>
              Add templates with a module name to see coverage.
            </p>
          )}
        </div>
      </details>

      <EditTemplateModal template={editing} modules={summary?.moduleOptions ?? []} onClose={() => setEditing(null)} />
      <ShareModal items={sharing} onClose={() => setSharing(null)} />
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmLabel="Yes, delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && doDelete(confirm.ids)}
      />
    </section>
  );
}
