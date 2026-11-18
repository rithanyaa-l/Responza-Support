import type { MediaKind } from '@/types/api';

export const KINDS: Record<MediaKind, { path: string; nm: string; pl: string; other: MediaKind; acc: string; hint: string; ok: (f: File) => boolean; blurb: string }> = {
  video: {
    path: '/videos',
    nm: 'video',
    pl: 'Training videos',
    other: 'doc',
    acc: 'video/*,.mp4,.webm,.mov,.m4v',
    hint: 'MP4, WebM or MOV · MP4 (H.264) plays everywhere',
    ok: (f) => /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v|mkv|avi)$/i.test(f.name),
    blurb: 'Recorded walkthroughs, grouped by module, for new joinees.',
  },
  doc: {
    path: '/documents',
    nm: 'document',
    pl: 'Documents',
    other: 'video',
    acc: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.rtf,image/*',
    hint: 'PDF, Word, Excel, PowerPoint, text or images',
    ok: (f) => /\.(pdf|docx?|xlsx?|pptx?|txt|csv|md|rtf|png|jpe?g|gif|webp|svg)$/i.test(f.name),
    blurb: 'Manuals, SOPs and sheets, grouped by module, for new joinees.',
  },
};

const sv = (d: string) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />;
export const I = {
  up: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
  dl: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>'),
  tr: sv('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
  play: sv('<polygon points="7 4 20 12 7 20" fill="currentColor"/>'),
  eye: sv('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
  file: sv('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>'),
  x: sv('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
  box: sv('<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>'),
};
