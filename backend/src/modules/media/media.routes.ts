import { Router, type Response } from 'express';
import { z } from 'zod';
import { has, need, requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { MEDIA_KINDS, MediaFile, toMediaDto } from '../../models/MediaFile.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { idParams } from '../../utils/objectId.js';
import { signFileToken, verifyFileToken } from '../../utils/tokens.js';
import { filenameForTitle } from './fileTypes.js';
import { mediaBucket } from './gridfs.js';
import { handleUpload } from './media.upload.js';

const listQuery = z.object({ kind: z.enum(MEDIA_KINDS).optional() });
const streamQuery = z.object({ token: z.string().min(1), download: z.enum(['0', '1']).default('0') });

const contentDisposition = (type: 'inline' | 'attachment', filename: string) =>
  `${type}; filename="${filename.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

function parseRange(header: string | undefined, size: number): { start: number; end: number } | null {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m) return null;
  let start = m[1] ? Number(m[1]) : NaN;
  let end = m[2] ? Number(m[2]) : size - 1;
  if (Number.isNaN(start)) {
    // suffix range: last N bytes
    start = Math.max(0, size - end);
    end = size - 1;
  }
  if (start > end || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

export const mediaRouter = Router();

/**
 * File bytes are served with a short-lived signed token in the query string so that
 * <video> and download links work without an Authorization header.
 */
mediaRouter.get(
  '/:id/file',
  validate({ params: idParams, query: streamQuery }),
  asyncHandler(async (req, res: Response) => {
    const { token, download } = req.query as unknown as z.infer<typeof streamQuery>;
    let payload;
    try {
      payload = verifyFileToken(token);
    } catch {
      throw ApiError.unauthorized('This link has expired. Open the file again.');
    }
    if (payload.mid !== req.params.id) throw ApiError.forbidden();
    if (download === '1' && !payload.dl) throw ApiError.forbidden("You don't have access to download files. Ask your admin.");

    const file = await MediaFile.findById(req.params.id).lean();
    if (!file) throw ApiError.notFound('This file could not be found');

    const size = file.length;
    const range = parseRange(req.headers.range, size);
    if (req.headers.range && !range) {
      res.status(416).setHeader('Content-Range', `bytes */${size}`).end();
      return;
    }

    res.setHeader('Content-Type', file.metadata?.mime ?? 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Disposition', contentDisposition(download === '1' ? 'attachment' : 'inline', file.filename));
    // Uploaded files are untrusted: never let them run scripts on the API origin.
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; media-src 'self'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=600');

    const stream = range
      ? mediaBucket().openDownloadStream(file._id, { start: range.start, end: range.end + 1 })
      : mediaBucket().openDownloadStream(file._id);
    if (range) {
      res.status(206);
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
      res.setHeader('Content-Length', String(range.end - range.start + 1));
    } else {
      res.setHeader('Content-Length', String(size));
    }
    stream.on('error', () => {
      if (!res.headersSent) res.status(404).json({ error: { code: 'NOT_FOUND', message: 'This file could not be found' } });
      else res.destroy();
    });
    req.on('close', () => stream.destroy());
    stream.pipe(res);
  }),
);

mediaRouter.use(requireAuth, requirePermission());

mediaRouter.get(
  '/',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { kind } = req.query as z.infer<typeof listQuery>;
    const files = await MediaFile.find(kind ? { 'metadata.kind': kind } : {}).sort({ uploadDate: -1 }).lean();
    res.json({ items: files.map(toMediaDto) });
  }),
);

mediaRouter.post(
  '/',
  need('media.upload'),
  asyncHandler(async (req, res) => {
    res.status(201).json(await handleUpload(req));
  }),
);

mediaRouter.post(
  '/:id/access',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    if (!(await MediaFile.exists({ _id: req.params.id }))) throw ApiError.notFound('This file could not be found');
    const id = req.params.id!;
    const canDownload = has(req, 'media.download');
    const token = encodeURIComponent(signFileToken({ sub: req.user!.id, mid: id, dl: canDownload }));
    const base = `/api/media/${id}/file?token=${token}`;
    res.json({ url: base, downloadUrl: canDownload ? `${base}&download=1` : null });
  }),
);

const renameBody = z.object({ title: z.string().trim().min(1, 'File name is required').max(200) });

/** Rename a file: the uploader (with upload access) or anyone who may manage every file. */
mediaRouter.patch(
  '/:id',
  validate({ params: idParams, body: renameBody }),
  asyncHandler(async (req, res) => {
    const file = await MediaFile.findById(req.params.id).lean();
    if (!file) throw ApiError.notFound('This file could not be found');
    const own = String(file.metadata?.uploadedById) === req.user!.id;
    if (!has(req, 'media.delete_any') && !(own && has(req, 'media.upload'))) {
      throw ApiError.forbidden('You can only rename files you uploaded.');
    }
    const { title } = req.body as z.infer<typeof renameBody>;
    await MediaFile.updateOne({ _id: file._id }, { $set: { 'metadata.title': title, filename: filenameForTitle(title, file.filename) } });
    res.json({ item: toMediaDto((await MediaFile.findById(file._id).lean())!) });
  }),
);

mediaRouter.delete(
  '/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const file = await MediaFile.findById(req.params.id).lean();
    if (!file) throw ApiError.notFound('This file could not be found');
    const own = String(file.metadata?.uploadedById) === req.user!.id;
    if (!has(req, 'media.delete_any') && !(own && has(req, 'media.delete_own'))) {
      throw ApiError.forbidden(
        has(req, 'media.delete_own') ? 'You can only delete files you uploaded.' : "You don't have access to delete files. Ask your admin.",
      );
    }
    // Removes the file record and all of its chunks.
    await mediaBucket().delete(file._id);
    await MediaFile.updateMany({ 'metadata.related': file._id }, { $pull: { 'metadata.related': file._id } });
    res.status(204).end();
  }),
);
