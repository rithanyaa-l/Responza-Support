import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { mediaApi } from '@/api/endpoints';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { fileSize } from '@/lib/text';
import { qk, useMediaList, useTemplateSummary } from '@/features/templates/hooks';
import type { MediaKind } from '@/types/api';
import { I, KINDS } from './kinds';

interface UploadApi {
  openUpload: (kind: MediaKind, files?: FileList | File[]) => void;
}
const Ctx = createContext<UploadApi | null>(null);
const defaultName = (f: File) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || f.name;
export const useUpload = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useUpload must be used inside UploadProvider');
  return c;
};

/** The upload popup (#upModal), shared by the Learning hub and the Videos / Documents pages. */
export function UploadProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const media = useMediaList();
  const summary = useTemplateSummary();
  const [kind, setKind] = useState<MediaKind | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  // The name each file will be saved under; starts as the file's own name without the extension.
  const [names, setNames] = useState<Map<File, string>>(new Map());
  // A name typed before any file is chosen; it is given to the first file.
  const [typedName, setTypedName] = useState('');
  const nameOf = (f: File) => names.get(f) ?? (f === files[0] && typedName.trim() ? typedName : defaultName(f));
  const [module, setModule] = useState('');
  const [related, setRelated] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState(false);
  const [msg, setMsg] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const moduleInput = useRef<HTMLInputElement>(null);
  const busy = progress !== null;

  const addFiles = useCallback(
    (k: MediaKind, list: FileList | File[], current: File[]) => {
      const next = [...current];
      for (const f of Array.from(list)) {
        if (!KINDS[k].ok(f)) {
          toast(`Skipped ${f.name}: not a supported ${KINDS[k].nm} file`, 'warn');
          continue;
        }
        if (!next.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) next.push(f);
      }
      return next;
    },
    [toast],
  );

  const openUpload = useCallback(
    (k: MediaKind, initial?: FileList | File[]) => {
      if (busy) return;
      setKind(k);
      setFiles(initial ? addFiles(k, initial, []) : []);
      setNames(new Map());
      setTypedName('');
      setModule('');
      setRelated(new Set());
      setBad(false);
      setMsg('');
      setTimeout(() => document.getElementById('upName')?.focus(), 40);
    },
    [busy, addFiles],
  );

  const close = () => !busy && setKind(null);

  const allModules = useMemo(() => {
    const s = new Set<string>();
    media.data?.forEach((m) => m.module && s.add(m.module));
    summary.data?.modules.forEach((m) => s.add(m.name));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [media.data, summary.data]);

  const upload = async () => {
    if (!kind || busy) return;
    const mod = module.trim();
    setBad(!mod);
    if (!mod) {
      setMsg('Module is required.');
      return toast('Required: Module', 'warn');
    }
    if (!files.length) {
      setMsg('Choose at least one file first.');
      return toast(`Choose at least one ${KINDS[kind].nm} file`, 'warn');
    }
    const titles = files.map((f) => nameOf(f).trim());
    if (titles.some((t) => !t)) {
      setMsg('Give every file a name.');
      return toast('Required: File name', 'warn');
    }
    setProgress(0);
    setMsg(`Uploading ${files.length} ${KINDS[kind].nm}${files.length > 1 ? 's' : ''}…`);
    try {
      const r = await mediaApi.upload(kind, mod, [...related], files, setProgress, titles);
      // The summary carries the module list used by the template forms, so a new module shows up there too.
      await Promise.all([qc.invalidateQueries({ queryKey: qk.media }), qc.invalidateQueries({ queryKey: qk.summary })]);
      setProgress(null);
      setKind(null);
      const nm = KINDS[kind].nm;
      const n = r.items.length;
      toast(`${n} ${nm}${n > 1 ? 's' : ''} uploaded to ${mod}`);
    } catch (e) {
      setProgress(null);
      setMsg('');
      toast(`Upload failed: ${(e as Error).message}`, 'warn');
    }
  };

  const c = kind ? KINDS[kind] : null;
  const relatedOptions = kind ? (media.data ?? []).filter((m) => m.kind === KINDS[kind].other) : [];

  return (
    <Ctx.Provider value={{ openUpload }}>
      {children}
      <Modal open={!!kind} onClose={close} id="upModal" boxClass="up-box" labelledBy="upT">
        {c && kind && (
          <>
            <div className="up-h">
              <div>
                <h3 id="upT">Upload {c.nm}s</h3>
                <p className="mut" id="upS">Add one or more files and choose the module they belong to.</p>
              </div>
            </div>
            <div className="up-b">
              <label
                className={`lib-drop${drag ? ' drag' : ''}`}
                onDragEnter={(e) => { e.preventDefault(); setDrag(true); }}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={(e) => { e.preventDefault(); setDrag(false); }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  const dropped = Array.from(e.dataTransfer.files);
                  setFiles((cur) => addFiles(kind, dropped, cur));
                  setMsg('');
                }}
              >
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  hidden
                  accept={c.acc}
                  onChange={(e) => {
                    // Copy now: the FileList is emptied when the input is reset below.
                    const list = Array.from(e.target.files ?? []);
                    if (list.length) setFiles((cur) => addFiles(kind, list, cur));
                    e.target.value = '';
                    setMsg('');
                  }}
                />
                <span className="ndi">{I.up}</span>
                <b>Drag files here, or click to browse</b>
                <span className="mut">{c.hint}</span>
              </label>
              <div className="up-names">
                <label htmlFor="upName">
                  File name <span className="req" title="Required">*</span>{' '}
                  <span className="mut">· the name shown in the library{files.length > 1 ? ' (one per file)' : ''}</span>
                </label>
                {files.length === 0 ? (
                  <input
                    id="upName"
                    maxLength={200}
                    autoComplete="off"
                    placeholder={`e.g. Month end ${c.nm === 'video' ? 'walkthrough' : 'checklist'} · or choose a file to fill it in`}
                    value={typedName}
                    onChange={(e) => {
                      setTypedName(e.target.value);
                      setMsg('');
                    }}
                  />
                ) : (
                  files.map((f, i) => (
                    <div key={`${f.name}-${f.size}-${f.lastModified}`} className="up-name">
                      <input
                        id={i === 0 ? 'upName' : undefined}
                        aria-label={`Name for ${f.name}`}
                        maxLength={200}
                        className={nameOf(f).trim() ? undefined : 'bad'}
                        value={nameOf(f)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setNames((m) => new Map(m).set(f, v));
                          setMsg('');
                        }}
                      />
                      <span className="mut up-orig" title={f.name}>
                        {f.name} · {fileSize(f.size)}
                      </span>
                      <button type="button" className="ibtn" aria-label={`Remove ${f.name}`} title="Remove" onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}>
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>
              <label htmlFor="upMod">
                Module <span className="req" title="Required">*</span>
              </label>
              <input
                id="upMod"
                ref={moduleInput}
                maxLength={80}
                placeholder="e.g. FIS"
                autoComplete="off"
                className={bad ? 'bad' : undefined}
                value={module}
                onChange={(e) => {
                  setModule(e.target.value);
                  setBad(false);
                  setMsg('');
                }}
                onKeyDown={(e) => e.key === 'Enter' && upload()}
              />
              <div className="up-mods">
                {allModules.length > 0 && <span className="mut">Existing:</span>}
                {allModules.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`mchip${m.toLowerCase() === module.trim().toLowerCase() ? ' on' : ''}`}
                    onClick={() => {
                      setModule(m);
                      setBad(false);
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <label>Related {KINDS[c.other].nm}s (optional)</label>
              <div className="lib-rel">
                {relatedOptions.length ? (
                  relatedOptions.map((x) => (
                    <label key={x.id}>
                      <input
                        type="checkbox"
                        checked={related.has(x.id)}
                        onChange={(e) =>
                          setRelated((s) => {
                            const n = new Set(s);
                            if (e.target.checked) n.add(x.id);
                            else n.delete(x.id);
                            return n;
                          })
                        }
                      />
                      {x.title}
                    </label>
                  ))
                ) : (
                  <span className="mut">No {KINDS[c.other].nm}s uploaded yet.</span>
                )}
              </div>
              <div className="up-prog" hidden={!busy}>
                <i style={{ width: `${progress ?? 0}%` }} />
              </div>
            </div>
            <div className="up-f">
              <span className="mut" role="status">
                {busy ? `${msg} ${progress}%` : msg}
              </span>
              <button type="button" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="p" onClick={upload} disabled={busy}>
                {I.up} Upload
              </button>
            </div>
          </>
        )}
      </Modal>
    </Ctx.Provider>
  );
}
