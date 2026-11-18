import { useNavigate } from 'react-router-dom';
import { useCan } from '@/auth/useCan';
import { Tx } from '@/components/Icon';
import { useUpload } from '@/features/media/UploadProvider';
import { KINDS } from '@/features/media/kinds';
import type { MediaKind } from '@/types/api';

function Tile({ kind, count }: { kind: MediaKind; count: number }) {
  const { openUpload } = useUpload();
  const navigate = useNavigate();
  const canUpload = useCan().can('media.upload');
  const video = kind === 'video';
  const nm = KINDS[kind].nm;
  return (
    <div className="hub-tile" data-k={kind}>
      <span className="lti">
        <Tx>{video ? '🎬' : '📚'}</Tx>
      </span>
      <b>{video ? 'Training videos' : 'Documents'}</b>
      <small id={video ? 'hubV' : 'hubD'}>
        {count ? `${count} ${nm}${count > 1 ? 's' : ''} available` : video ? 'Watch and upload videos' : 'Read and upload documents'}
      </small>
      <label hidden={!canUpload} className="lib-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); openUpload(kind, Array.from(e.dataTransfer.files)); }}>
        <input
          type="file"
          multiple
          accept={KINDS[kind].acc}
          hidden
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            if (list.length) openUpload(kind, list);
            e.target.value = '';
          }}
        />
        <span className="ndi">
          <Tx>⬆</Tx>
        </span>
        <b>Upload {nm}s</b>
        <span className="mut">Click to choose, or drag them here</span>
      </label>
      <div className="lib-files" />
      <div className="acts">
        {canUpload && (
          <button type="button" className="p sm" onClick={() => openUpload(kind)}>
            <Tx>{`⬆ Upload ${nm}s`}</Tx>
          </button>
        )}
        <button type="button" className="sm" onClick={() => { navigate(KINDS[kind].path); window.scrollTo(0, 0); }}>
          Open {nm}s →
        </button>
      </div>
      <span className="mut" role="status" />
    </div>
  );
}

export function HubCard({ videos, documents }: { videos: number; documents: number }) {
  return (
    <section className="card" id="hubCard" aria-label="Learning hub">
      <div className="sh">
        <h2>
          <Tx>🎓 Learning hub</Tx>
        </h2>
        <span className="mut">Recorded videos and documents to get started quickly.</span>
      </div>
      <div className="hub-grid">
        <Tile kind="video" count={videos} />
        <Tile kind="doc" count={documents} />
      </div>
    </section>
  );
}
