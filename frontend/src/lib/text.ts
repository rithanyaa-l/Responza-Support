import type { Template } from '@/types/api';

export const H1 = 'Problem? No Problem!';
export const H2 = "Problem? Let's Debug!";

export const joinBody = (np: string, dbg: string) => (np && dbg ? `${H1}\n${np}\n\n${H2}\n${dbg}` : np || dbg);

export function splitBody(body: string): { np: string; dbg: string } {
  const b = String(body ?? '');
  const i = b.indexOf(H1);
  const j = b.indexOf(H2);
  if (i < 0 && j < 0) return { np: b.trim(), dbg: '' };
  if (i >= 0 && j > i) return { np: b.slice(i + H1.length, j).trim(), dbg: b.slice(j + H2.length).trim() };
  if (i >= 0) return { np: b.slice(i + H1.length).trim(), dbg: '' };
  return { np: b.slice(0, j).trim(), dbg: b.slice(j + H2.length).trim() };
}

export const fullBody = (t: Template) => joinBody(t.customerReply, t.debugNotes);

/** Text put on the clipboard by the copy buttons: both parts with their headings; an empty part reads NIL. */
export const copyBoth = (np: string, dbg: string) => `${H1}\n${np.trim() || 'NIL'}\n\n🛠 ${H2}\n${dbg.trim() || 'NIL'}`;

export const tn = (n: number) => (n === 1 ? 'Template' : 'Templates');

export function ago(ts: string | number | Date): string {
  const m = Math.max(1, Math.round((Date.now() - new Date(ts).getTime()) / 60000));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
}

export const fileSize = (b: number) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

export const extOf = (n: string) => (String(n).split('.').pop() ?? '').toLowerCase();

/** Text shared with others: the customer reply only, unless internal notes are asked for. */
export const shareText = (items: Template[], withDebug = false) =>
  items
    .map(
      (t) =>
        `${t.title || 'Untitled template'}${t.module ? ` [${t.module}]` : ''}\n\n${withDebug ? fullBody(t) : t.customerReply}`,
    )
    .join('\n\n----------\n\n');
