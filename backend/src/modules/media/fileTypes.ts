import type { MediaKind } from '../../models/MediaFile.js';

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  md: 'text/markdown',
  rtf: 'application/rtf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/webm',
  avi: 'video/x-msvideo',
};

const ALLOWED_EXT: Record<MediaKind, Set<string>> = {
  video: new Set(['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi']),
  doc: new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'md', 'rtf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']),
};

export const extOf = (name: string) => (name.split('.').pop() ?? '').toLowerCase();

export function isAllowed(kind: MediaKind, filename: string, mime: string): boolean {
  const ext = extOf(filename);
  if (ALLOWED_EXT[kind].has(ext)) return true;
  return kind === 'video' && /^video\//.test(mime);
}

export const mimeFor = (filename: string, fallback: string) =>
  MIME_BY_EXT[extOf(filename)] ?? (fallback || 'application/octet-stream');

export const titleFromFilename = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200) || 'Untitled';

/** Strips path parts and control characters from a client-supplied filename. */
export const safeFilename = (name: string) =>
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  (name.split(/[\\/]/).pop() ?? 'file').replace(/[\u0000-\u001f"]/g, '').slice(0, 200) || 'file';
