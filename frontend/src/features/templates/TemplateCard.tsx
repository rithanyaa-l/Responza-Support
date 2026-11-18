import { memo, type MouseEvent } from 'react';
import { Tx } from '@/components/Icon';
import { H1, H2, ago } from '@/lib/text';
import type { Template } from '@/types/api';

export type CardAction = 'star' | 'del' | 'copy' | 'share' | 'edit' | 'view';

const TRASH = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);
const COPY = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

function Meta({ t }: { t: Template }) {
  const ts = t.updatedAt ?? t.createdAt;
  const who = (t.updatedByName || t.ownerName).trim();
  const verb = t.updatedByName ? 'Updated by' : 'Created by';
  return (
    <div className="meta">
      <div className="ml">
        {ts && (
          <span title={`Last updated: ${new Date(ts).toLocaleString()}`}>
            <Tx>{`🕒 ${Date.now() - new Date(ts).getTime() > 2592e6 ? new Date(ts).toLocaleDateString() : ago(ts)}`}</Tx>
          </span>
        )}
        <span className="uc" title="Times copied" hidden={!t.usageCount}>
          Used {t.usageCount}×
        </span>
      </div>
      {who && (
        <span className="mby" title={`${verb} ${who}`}>
          <i className="av" aria-hidden="true">
            {who.charAt(0).toUpperCase()}
          </i>
          <span className="mbn">
            {verb} <b>{who}</b>
          </span>
        </span>
      )}
    </div>
  );
}

interface Props {
  t: Template;
  open: boolean;
  picked: boolean;
  canDelete: boolean;
  canEdit: boolean;
  onAction: (a: CardAction, t: Template, el: HTMLElement) => void;
  onPick: (id: string, on: boolean) => void;
}

export const TemplateCard = memo(function TemplateCard({ t, open, picked, canDelete, canEdit, onAction, onPick }: Props) {
  const act = (a: CardAction) => (e: MouseEvent<HTMLElement>) => {
    e.preventDefault();
    onAction(a, t, e.currentTarget);
  };
  const sev = t.severity || 'Medium';
  const hasParts = !!t.debugNotes;
  const checkbox = (
    <input type="checkbox" className="chk" data-id={t.id} checked={picked} aria-label="Select template" onChange={(e) => onPick(t.id, e.target.checked)} />
  );

  return (
    <article className={`t sev-${sev} ${open ? 'open' : ''} ${picked ? 'picked' : ''}`} data-id={t.id}>
      <button className={`star ${t.starred ? 'on' : ''}`} onClick={act('star')} aria-label={t.starred ? 'Remove star' : 'Star this template'} title={t.starred ? 'Remove star' : 'Star this template'}>
        <Tx>{t.starred ? '★' : '☆'}</Tx>
      </button>
      {canDelete && (
        <button className="cpi dlt" onClick={act('del')} aria-label="Delete template" title="Delete template">
          {TRASH}
        </button>
      )}
      <button className="cpi" onClick={act('copy')} aria-label="Copy template" title="Copy template">
        {COPY}
      </button>
      {t.module ? (
        <div className="mod">
          {checkbox}
          <Tx>📦 </Tx>
          <span className="mt">{t.module}</span>
        </div>
      ) : (
        <div className="mod none">
          {checkbox}
          <Tx>📦 No module</Tx>
        </div>
      )}
      <h3>
        {t.title ? t.title : <span className="mut">Untitled template</span>} <span className={`pill ${sev}`}>{sev}</span>
        <span className="ty">
          <Tx>{t.type === 'voice' ? '🎙️ Voice' : '📝 Text'}</Tx>
        </span>
      </h3>
      <div className="tg">
        {t.keywords.map((k) => (
          <span key={k} className="chip">
            {k}
          </span>
        ))}
      </div>
      <div className={`pre${hasParts ? ' parts' : ''}`}>
        {hasParts ? (
          <>
            <div className="pp ok">
              <span className="pph">
                <Tx>{`✅ ${H1}`}</Tx>
              </span>
              <span className="paud">for customer reply</span>
              <div className="pt">{t.customerReply}</div>
            </div>
            <div className="pp dbg">
              <span className="pph">🛠 {H2}</span>
              <span className="paud">for tech team debug</span>
              <div className="pt">{t.debugNotes}</div>
            </div>
          </>
        ) : (
          t.customerReply
        )}
      </div>
      <a href="#" className="rm" onClick={act('view')}>
        {open ? 'Show less' : 'Read more'}
      </a>
      <Meta t={t} />
      <div className="acts">
        <button className="sm" onClick={act('share')}>
          <Tx>🔗 Share</Tx>
        </button>
        {canEdit && (
          <button className="sm" onClick={act('edit')}>
            <Tx>✏️ Edit</Tx>
          </button>
        )}
      </div>
    </article>
  );
});
