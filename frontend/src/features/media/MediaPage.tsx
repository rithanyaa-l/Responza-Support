import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { mediaApi } from '@/api/endpoints';
import { useCan } from '@/auth/useCan';
import { Dropdown } from '@/components/form/Dropdown';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { extOf, fileSize } from '@/lib/text';
import { qk, useMediaList } from '@/features/templates/hooks';
import type { MediaItem, MediaKind } from '@/types/api';
import { I, KINDS } from './kinds';
import { MediaViewer } from './MediaViewer';
import { useUpload } from './UploadProvider';

export function MediaPage({ kind }: { kind: MediaKind }) {
  const c = KINDS[kind];
  const { toast } = useToast();
  const { openUpload } = useUpload();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const media = useMediaList();
  const [q, setQ] = useState('');
  const [mod, setMod] = useState('');
  const [viewing, setViewing] = useState<MediaItem | null>(null);
  const [deleting, setDeleting] = useState<MediaItem | null>(null);

  const all = useMemo(() => (media.data ?? []).filter((x) => x.kind === kind), [media.data, kind]);
  const mods = useMemo(() => [...new Set(all.map((x) => x.module).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [all]);
  const term = q.trim().toLowerCase();
  const list = all.filter(
    (x) => (!term || `${x.title} ${x.module}`.toLowerCase().includes(term)) && (!mod || (mod === '__none' ? !x.module : x.module === mod)),
  );
  const { can, canDeleteMedia: canDelete, canRenameMedia: canRename } = useCan();
  const [renaming, setRenaming] = useState<{ item: MediaItem; title: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  const saveName = async () => {
    if (!renaming) return;
    const title = renaming.title.trim();
    if (!title) return toast('Required: File name', 'warn');
    setSavingName(true);
    try {
      const { item } = await mediaApi.rename(renaming.item.id, title);
      await qc.invalidateQueries({ queryKey: qk.media });
      if (viewing?.id === item.id) setViewing(item);
      toast(`Renamed to “${item.title}”`);
      setRenaming(null);
    } catch (e) {
      toast((e as Error).message, 'warn');
    } finally {
      setSavingName(false);
    }
  };
  const canUpload = can('media.upload');
  const canDownload = can('media.download');

  const download = async (x: MediaItem) => {
    try {
      const { downloadUrl } = await mediaApi.access(x.id);
      if (!downloadUrl) return toast("You don't have access to download files. Ask your admin.", 'warn');
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = x.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  const remove = async () => {
    const x = deleting;
    setDeleting(null);
    if (!x) return;
    try {
      if (viewing?.id === x.id) setViewing(null);
      await mediaApi.remove(x.id);
      await Promise.all([qc.invalidateQueries({ queryKey: qk.media }), qc.invalidateQueries({ queryKey: qk.summary })]);
      toast(`Deleted “${x.title}”`);
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
  };

  return (
    <main className="wrap pg" id={`pg-${kind === 'video' ? 'videos' : 'docs'}`} data-k={kind}>
      <div className="lib-top">
        <button type="button" className="sm" onClick={() => navigate('/')}>
          ← Back to Responza
        </button>
      </div>
      <div className="lib-head">
        <div>
          <h1>{c.pl}</h1>
          <p className="mut">{c.blurb}</p>
        </div>
        {canUpload && (
          <button type="button" className="p" onClick={() => openUpload(kind)}>
            {I.up} Upload {c.nm}s
          </button>
        )}
      </div>
      <section className="card lib-tools">
        <div>
          <label htmlFor={`lq-${kind}`}>Search</label>
          <input id={`lq-${kind}`} type="search" placeholder="Search by name or module…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`lm-${kind}`}>Filter by module</label>
          <Dropdown
            id={`lm-${kind}`}
            value={mod}
            onChange={setMod}
            options={[
              { value: '', label: 'All modules' },
              ...mods.map((m) => ({ value: m, label: m })),
              ...(all.some((x) => !x.module) ? [{ value: '__none', label: 'No module' }] : []),
            ]}
          />
        </div>
        <div className="lib-cnt mut" role="status">
          {list.length === all.length ? `${all.length} ${c.nm}${all.length === 1 ? '' : 's'}` : `Showing ${list.length} of ${all.length}`}
        </div>
      </section>
      <div className="lib-grid">
        {media.isLoading ? (
          <div className="empty nodata">
            <p className="mut">Loading…</p>
          </div>
        ) : list.length ? (
          list.map((x) => {
            const rel = x.related.filter((id) => media.data?.some((m) => m.id === id)).length;
            return (
              <article className="lib-card" key={x.id}>
                <button type="button" className={`lib-thumb k-${kind}`} aria-label={`${kind === 'video' ? 'Watch' : 'View'} ${x.title}`} onClick={() => setViewing(x)}>
                  {kind === 'video' ? <span className="pb">{I.play}</span> : I.file}
                  <span className="lib-ext">{extOf(x.filename).toUpperCase()}</span>
                </button>
                <div className="lib-body">
                  <div>
                    <span className="chip">
                      {I.box} {x.module || 'No module'}
                    </span>
                  </div>
                  <h3>{x.title}</h3>
                  <div className="meta">
                    <span>{fileSize(x.size)}</span>
                    <span>
                      {new Date(x.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                      {x.uploadedByName ? ` · ${x.uploadedByName}` : ''}
                    </span>
                    {rel > 0 && <span>{rel} related</span>}
                  </div>
                  <div className="acts">
                    <button type="button" className="sm p" onClick={() => setViewing(x)}>
                      {kind === 'video' ? I.play : I.eye} {kind === 'video' ? 'Watch' : 'View'}
                    </button>
                    {canDownload && (
                      <button type="button" className="sm" onClick={() => download(x)}>
                        {I.dl} Download
                      </button>
                    )}
                    {canRename(x) && (
                      <button type="button" className="sm" title="Rename" aria-label={`Rename ${x.title}`} onClick={() => setRenaming({ item: x, title: x.title })}>
                        {I.pen}
                      </button>
                    )}
                    {canDelete(x) && (
                      <button type="button" className="sm d" title="Delete" aria-label={`Delete ${x.title}`} onClick={() => setDeleting(x)}>
                        {I.tr}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="empty nodata">
            <h3>{all.length ? 'Nothing matches your filters' : `No ${c.nm}s yet`}</h3>
            <p className="mut">{all.length ? 'Try a different word or module.' : `Upload the first ${c.nm} and tag it with a module.`}</p>
            {!all.length && canUpload && (
              <button type="button" className="p" onClick={() => openUpload(kind)}>
                {I.up} Upload {c.nm}s
              </button>
            )}
          </div>
        )}
      </div>

      <MediaViewer item={viewing} all={media.data ?? []} onOpen={setViewing} onClose={() => setViewing(null)} onDownload={canDownload ? download : undefined} />
      <Modal open={!!deleting} onClose={() => setDeleting(null)} id="cfModal" boxClass="cf-box" labelledBy="cfT" role="alertdialog">
        <h3 id="cfT">Delete this file?</h3>
        <p>
          <b id="cfName">{deleting?.title}</b> will be removed permanently. This cannot be undone.
        </p>
        <div className="acts" style={{ justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => setDeleting(null)}>
            Cancel
          </button>
          <button type="button" className="d" autoFocus onClick={remove}>
            {I.tr} Delete
          </button>
        </div>
      </Modal>
      <Modal open={!!renaming} onClose={() => !savingName && setRenaming(null)} id="rnModal" labelledBy="rnT">
        <h3 id="rnT">Rename {c.nm}</h3>
        <label htmlFor="rnV">
          File name <span className="req" title="Required">*</span>
        </label>
        <input
          id="rnV"
          autoFocus
          maxLength={200}
          className={renaming && !renaming.title.trim() ? 'bad' : undefined}
          value={renaming?.title ?? ''}
          onChange={(e) => renaming && setRenaming({ ...renaming, title: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && saveName()}
        />
        <p className="fhint">The new name is shown in the library and used when the file is downloaded. The file itself is not changed.</p>
        <div className="acts" style={{ justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => setRenaming(null)} disabled={savingName}>
            Cancel
          </button>
          <button type="button" className="p" onClick={saveName} disabled={savingName}>
            Save name
          </button>
        </div>
      </Modal>
    </main>
  );
}
