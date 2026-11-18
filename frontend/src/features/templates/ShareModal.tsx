import { useEffect, useState } from 'react';
import { Tx } from '@/components/Icon';
import { Modal } from '@/components/Modal';
import { useToast } from '@/components/Toast';
import { copyText, openExternal } from '@/lib/clipboard';
import { shareText } from '@/lib/text';
import type { Template } from '@/types/api';

/** Share as plain text. Sends only the customer reply unless the agent opts in to the internal notes. */
export function ShareModal({ items, onClose }: { items: Template[] | null; onClose: () => void }) {
  const { toast } = useToast();
  const [withDebug, setWithDebug] = useState(false);
  useEffect(() => setWithDebug(false), [items]);

  if (!items) return <Modal open={false} onClose={onClose} id="smodal" labelledBy="smt">{null}</Modal>;
  const one = items.length === 1;
  const title = one ? items[0]!.title || 'Support template' : 'Support templates';
  const txt = shareText(items, withDebug);

  return (
    <Modal open onClose={onClose} id="smodal" labelledBy="smt">
      <h3 id="smt">
        <Tx>{`🔗 ${one ? 'Share template' : `Share ${items.length} templates`}`}</Tx>
      </h3>
      <p id="smp" className="mut">
        {one ? items[0]!.title : 'Shares the selected templates as plain text.'}
      </p>
      <label className="sa" style={{ margin: '4px 0 0' }}>
        <input type="checkbox" className="chk" checked={withDebug} onChange={(e) => setWithDebug(e.target.checked)} />
        <span>Include internal debug notes (for teammates only, never for customers)</span>
      </label>
      <div className="sgrid">
        <button
          onClick={async () => {
            toast((await copyText(txt)) ? 'Copied – ready to paste' : 'Press Ctrl+C to copy');
            onClose();
          }}
        >
          <Tx>📋 Copy text</Tx>
        </button>
        <button
          onClick={() => {
            openExternal(`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(txt)}`);
            onClose();
          }}
        >
          <Tx>✉️ Email</Tx>
        </button>
        <button
          onClick={() => {
            openExternal(`https://wa.me/?text=${encodeURIComponent(txt)}`);
            onClose();
          }}
        >
          <Tx>💬 WhatsApp</Tx>
        </button>
        {'share' in navigator && (
          <button
            onClick={() => {
              navigator.share({ title, text: txt }).catch(() => undefined);
              onClose();
            }}
          >
            <Tx>📤 More apps…</Tx>
          </button>
        )}
      </div>
      <div className="acts" style={{ justifyContent: 'flex-end' }}>
        <button onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}
