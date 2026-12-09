import { useEffect, useRef, useState } from 'react';
import { mediaApi } from '@/api/endpoints';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { extOf } from '@/lib/text';
import type { MediaItem } from '@/types/api';
import { I } from './kinds';

/** Renders a document preview into `box` (PDF pages, Word, Excel, images, text). */
async function renderPreview(url: string, item: MediaItem, box: HTMLElement, alive: () => boolean) {
  const e = extOf(item.filename);
  const fetchBlob = async () => {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('load');
    return res.blob();
  };

  if (e === 'pdf') {
    const pdfjs = await import('pdfjs-dist');
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await (await fetchBlob()).arrayBuffer()) }).promise;
    const n = Math.min(doc.numPages, 40);
    const w = Math.max(280, Math.min((box.clientWidth || 820) - 4, 900));
    box.innerHTML = '';
    for (let i = 1; i <= n; i++) {
      if (!alive()) return;
      const pg = await doc.getPage(i);
      const v0 = pg.getViewport({ scale: 1 });
      const vp = pg.getViewport({ scale: (w / v0.width) * 1.5 });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      c.style.cssText = `width:${w}px;height:${(v0.height * w) / v0.width}px`;
      box.appendChild(c);
      await pg.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
    }
    if (doc.numPages > n) box.insertAdjacentHTML('beforeend', `<p class="mut">Showing the first ${n} of ${doc.numPages} pages. Download to read the rest.</p>`);
  } else if (e === 'docx') {
    const mammoth = await import('mammoth');
    const r = await mammoth.convertToHtml({ arrayBuffer: await (await fetchBlob()).arrayBuffer() });
    if (!alive()) return;
    // mammoth produces plain semantic HTML from the document (no scripts or event handlers).
    box.innerHTML = `<div class="doc-html">${r.value || '<p class="mut">This document has no readable text.</p>'}</div>`;
    box.querySelectorAll('a[href]').forEach((a) => {
      if (!/^(https?:|mailto:|#)/i.test(a.getAttribute('href') ?? '')) a.removeAttribute('href');
      else a.setAttribute('rel', 'noopener noreferrer');
    });
  } else if (/^(xlsx|xls|xlsm)$/.test(e)) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await (await fetchBlob()).arrayBuffer(), { type: 'array' });
    if (!alive()) return;
    box.innerHTML = '';
    for (const name of wb.SheetNames.slice(0, 6)) {
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name]!, { header: 1, defval: '' }).slice(0, 300);
      const h = document.createElement('h4');
      h.className = 'sheet-n';
      h.textContent = name;
      const wrap = document.createElement('div');
      wrap.className = 'sheet-w';
      const table = document.createElement('table');
      table.className = 'sheet';
      for (const r of rows) {
        const tr = table.insertRow();
        for (const cell of r) tr.insertCell().textContent = String(cell);
      }
      wrap.appendChild(table);
      box.append(h, wrap);
    }
  } else if (/^image\//.test(item.mime)) {
    box.innerHTML = '';
    const img = document.createElement('img');
    img.className = 'lib-media';
    img.alt = '';
    img.src = url;
    box.appendChild(img);
  } else if (/^(txt|csv|md)$/.test(e)) {
    const tx = await (await fetchBlob()).text();
    if (!alive()) return;
    const pre = document.createElement('pre');
    pre.className = 'lib-media';
    pre.textContent = tx.slice(0, 100000) + (tx.length > 100000 ? '\n… (download to read the rest)' : '');
    box.replaceChildren(pre);
  } else {
    box.innerHTML = `<div class="lib-note"><b>Preview is not available for .${e.replace(/[^a-z0-9]/g, '')} files.</b><br>Download it to open in PowerPoint or another app.</div>`;
  }
}

interface Props {
  item: MediaItem | null;
  all: MediaItem[];
  onOpen: (m: MediaItem) => void;
  onClose: () => void;
  /** Left out for people who may not download files. */
  onDownload?: (m: MediaItem) => void;
}

export function MediaViewer({ item, all, onOpen, onClose, onDownload }: Props) {
  const { toast } = useToast();
  const [url, setUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tok = useRef(0);

  useEffect(() => {
    setUrl(null);
    setVideoError(false);
    if (!item) return;
    const my = ++tok.current;
    mediaApi
      .access(item.id)
      .then((r) => my === tok.current && setUrl(r.url))
      .catch((e: Error) => toast(e.message, 'warn'));
  }, [item, toast]);

  useEffect(() => {
    if (!item || !url || item.kind === 'video' || !box.current) return;
    const my = tok.current;
    renderPreview(url, item, box.current, () => my === tok.current).catch(() => {
      if (my !== tok.current || !box.current) return;
      box.current.innerHTML = `<div class="lib-note"><b>Couldn't show a preview.</b><br>Some protected files can’t be previewed. Use Download to open the file.</div>`;
    });
  }, [item, url]);

  const related = item ? item.related.map((id) => all.find((m) => m.id === id)).filter((m): m is MediaItem => !!m) : [];

  return (
    <Modal open={!!item} onClose={onClose} id="libView" boxClass="lib-box" labelledBy="libVT">
      {item && (
        <>
          <div className="lib-vh">
            <h3 id="libVT">{item.title}</h3>
          </div>
          <div id="libVB">
            {item.kind === 'video' ? (
              <>
                {url && !videoError && (
                  <video
                    className="lib-media"
                    controls
                    playsInline
                    preload="auto"
                    autoPlay
                    src={url}
                    controlsList={onDownload ? undefined : 'nodownload'}
                    onContextMenu={onDownload ? undefined : (e) => e.preventDefault()}
                    onError={() => setVideoError(true)}
                  />
                )}
                <p className="lib-note" hidden={!videoError}>
                  <b>This video can&apos;t be played here.</b>
                  <br />
                  Its format ({extOf(item.filename).toUpperCase()}) or codec isn&apos;t supported by your browser.{' '}
                  {onDownload ? 'Use Download to watch it, or upload an MP4 (H.264) version.' : 'Ask your admin to upload an MP4 (H.264) version.'}
                </p>
              </>
            ) : (
              <div className="doc-pv" ref={box}>
                <p className="mut pv-load">Loading preview…</p>
              </div>
            )}
            <div className="lib-vf">
              <span className="chip">
                {I.box} {item.module || 'No module'}
              </span>
              <span className="grow" />
              {onDownload && (
                <button type="button" className="sm" onClick={() => onDownload(item)}>
                  {I.dl} Download
                </button>
              )}
            </div>
            {related.length > 0 && (
              <div className="acts">
                <span className="mut">Related:</span>
                {related.map((x) => (
                  <button key={x.id} type="button" className="sm" onClick={() => onOpen(x)}>
                    {x.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
