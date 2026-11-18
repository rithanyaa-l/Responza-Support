import { joinBody } from '@/lib/text';
import type { Template } from '@/types/api';

export const SHOT_LINE = 'Thanks for sharing the screenshot – it helps us see exactly what you are facing.';

export const FALLBACK_REPLY =
  'Hi {customer},\n\nThank you for contacting support. We have received your message and are looking into it. To help us fix this quickly, could you please share:\n1. What you were trying to do when the issue happened\n2. The exact time, and the page or module where it occurred\n3. Any error message you saw\n\nWe will get back to you with an update shortly.\n\nRegards,\n{agent}';

export interface Fill {
  customer: string;
  module: string;
  agent: string;
  ticket: string;
}

/** Fills {customer}, {module}, {agent} and {ticket}. Without a ticket number the ticket reference is removed. */
export function fillPlaceholders(text: string, f: Fill): string {
  let out = text
    .replace(/\{customer\}/g, f.customer || 'there')
    .replace(/\{module\}/g, f.module || 'the affected feature')
    .replace(/\{agent\}/g, f.agent || 'Support Team');
  const ticket = f.ticket.trim().replace(/^#/, '');
  if (ticket) return out.replace(/\{ticket\}/g, `#${ticket}`);
  out = out
    .split('\n')
    .filter((l) => !/^\s*(ticket|ref(erence)?)?\s*(no\.?|number|id)?\s*[:#-]?\s*\{ticket\}\s*\.?\s*$/i.test(l))
    .join('\n')
    .replace(/\s*\((ref|ticket)\s*\{ticket\}\)/gi, '')
    .replace(/\s+(as\s+)?ticket\s+\{ticket\}/gi, (_m, as) => (as ? ' as a ticket' : ' ticket'))
    .replace(/[ \t]*(on\s+)?(ticket\s*)?\{ticket\}/gi, '')
    .replace(/\n{3,}/g, '\n\n');
  return out;
}

/**
 * Builds the suggested reply from a template. With a screenshot attached, numbered steps that ask
 * for a screenshot are dropped (and the list renumbered) and a thank-you line is added.
 */
export function buildReply(t: Template | null, hasShot: boolean, fill: Fill): { text: string; removed: boolean } {
  let body = t ? joinBody(t.customerReply, t.debugNotes) : FALLBACK_REPLY;
  let removed = false;
  if (hasShot) {
    const keep: string[] = [];
    for (const l of body.split('\n')) {
      if (/^\s*\d+\.\s/.test(l) && /screenshot|screen recording/i.test(l)) removed = true;
      else keep.push(l);
    }
    let n = 0;
    body = keep
      .map((l) => {
        if (/^\s*\d+\.\s/.test(l)) {
          n++;
          return l.replace(/^(\s*)\d+\./, `$1${n}.`);
        }
        n = 0;
        return l;
      })
      .join('\n');
    const i = body.indexOf('\n\n');
    const j = i > 0 ? body.indexOf('\n\n', i + 2) : -1;
    const k = j > 0 ? j : i;
    body = k > 0 ? `${body.slice(0, k)}\n\n${SHOT_LINE}${body.slice(k)}` : `${SHOT_LINE}\n\n${body}`;
  }
  return { text: fillPlaceholders(body, fill), removed };
}

export function defaultDebug(hasShot: boolean): string {
  const steps = [
    'Reproduce the issue on the reported page or module with the same user role',
    'Check the application and server logs around the time of the issue',
    'Verify the faculty or user record and data involved (IDs, status, mandatory fields)',
    'Note the error code or message and confirm whether other users are affected',
  ];
  if (hasShot) steps.unshift('Review the customer screenshot for the exact page, error and values');
  return `Debug checklist for the tech team:\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}`;
}

export const aiLevel = (c: number) => {
  const v = Math.max(0, Math.min(100, Math.round(c || 0)));
  return v >= 75
    ? { key: 's-strong' as const, label: `High confidence · ${v}%` }
    : v >= 45
      ? { key: 's-good' as const, label: `Medium confidence · ${v}%` }
      : { key: 's-poss' as const, label: `Low confidence · ${v}%` };
};

export const matchLevel = (s: number) =>
  s >= 7 ? { key: 's-strong' as const, label: 'Strong match' } : s >= 3 ? { key: 's-good' as const, label: 'Good match' } : { key: 's-poss' as const, label: 'Possible match' };

/** Resizes an image to at most 1568px on the long side and returns base64 JPEG (for the AI request). */
export function imageToJpegBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1568 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read the image'));
    };
    img.src = url;
  });
}
