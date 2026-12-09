import { createHash } from 'node:crypto';
import Busboy from 'busboy';
import type { Request } from 'express';
import { Types } from 'mongoose';
import { env } from '../../config/env.js';
import { MEDIA_KINDS, MediaFile, toMediaDto, type MediaDto, type MediaKind } from '../../models/MediaFile.js';
import { ApiError } from '../../utils/ApiError.js';
import { filenameForTitle, mimeFor, safeFilename, titleFromFilename } from './fileTypes.js';
import { mediaBucket } from './gridfs.js';

export interface UploadResult {
  items: MediaDto[];
}

/** MAX_VIDEO_MB / MAX_DOCUMENT_MB in bytes; 0 (the default) means no limit. */
const maxBytesFor = (kind: MediaKind) => {
  const mb = kind === 'video' ? env.MAX_VIDEO_MB : env.MAX_DOCUMENT_MB;
  return mb > 0 ? mb * 1024 * 1024 : Infinity;
};

/**
 * Streams a multipart upload straight into GridFS (nothing is buffered in memory or on disk).
 * The app's details go into the GridFS file's `metadata`, so each upload is one record.
 * The form must send the `kind` and `module` fields (and optional `related`) before the files.
 * Optional `title` fields, one per file in the same order, give each file its name.
 * Every file is accepted: any type, any number, and the same file may be uploaded again.
 */
export function handleUpload(req: Request): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const fields: { kind?: MediaKind; module?: string; related: string[]; titles: string[] } = { related: [], titles: [] };
    let fileIndex = 0;
    const stored: Types.ObjectId[] = [];
    const pending: Promise<void>[] = [];
    let failure: ApiError | null = null;

    const fail = (e: ApiError) => {
      failure ??= e;
    };

    let bb: Busboy.Busboy;
    try {
      bb = Busboy({ headers: req.headers, limits: { fields: 500, fieldSize: 10_000 } });
    } catch {
      reject(ApiError.badRequest('Expected a multipart/form-data upload'));
      return;
    }

    bb.on('field', (name, value) => {
      if (name === 'kind' && (MEDIA_KINDS as readonly string[]).includes(value)) fields.kind = value as MediaKind;
      else if (name === 'module') fields.module = value.trim().slice(0, 80);
      else if (name === 'related' && Types.ObjectId.isValid(value)) fields.related.push(value);
      else if (name === 'title') fields.titles.push(value.trim().slice(0, 200));
    });

    bb.on('file', (_name, stream, info) => {
      const original = safeFilename(info.filename ?? 'file');
      const chosen = fields.titles[fileIndex++] ?? '';
      const title = chosen || titleFromFilename(original);
      const filename = chosen ? filenameForTitle(chosen, original) : original;
      const mime = mimeFor(original, info.mimeType);
      if (failure) return void stream.resume();
      if (!fields.kind || !fields.module) {
        fail(ApiError.badRequest('Module is required.'));
        return void stream.resume();
      }
      const kind = fields.kind;
      const maxBytes = maxBytesFor(kind);
      const upload = mediaBucket().openUploadStream(filename, {
        metadata: {
          kind,
          title,
          module: fields.module,
          mime,
          related: [],
          uploadedById: new Types.ObjectId(req.user!.id),
          uploadedByName: req.user!.name,
        },
      });
      const id = upload.id as unknown as Types.ObjectId;
      const hash = createHash('sha256');
      let size = 0;
      let tooLarge = false;

      pending.push(
        new Promise<void>((done) => {
          stream.on('data', (chunk: Buffer) => {
            size += chunk.length;
            hash.update(chunk);
            if (size > maxBytes && !tooLarge) {
              tooLarge = true;
              stream.unpipe(upload);
              stream.resume();
              void upload.abort().catch(() => undefined);
              fail(new ApiError(413, `${filename} is larger than ${maxBytes / 1048576} MB`, 'TOO_LARGE'));
              done();
            }
          });
          upload.on('finish', async () => {
            if (tooLarge) return done();
            try {
              // The checksum is kept for reference only; identical files are allowed.
              await MediaFile.updateOne({ _id: id }, { $set: { 'metadata.sha256': hash.digest('hex') } });
              stored.push(id);
            } catch {
              await mediaBucket().delete(id).catch(() => undefined);
              fail(new ApiError(500, 'Could not save the file. Please try again.', 'STORAGE'));
            }
            done();
          });
          upload.on('error', () => {
            fail(new ApiError(500, 'Could not save the file. Please try again.', 'STORAGE'));
            done();
          });
          stream.pipe(upload);
        }),
      );
    });

    bb.on('error', () => fail(ApiError.badRequest('The upload was interrupted')));

    bb.on('close', async () => {
      await Promise.all(pending);
      // GridFS delete removes the file record and its chunks together.
      const cleanup = () => Promise.all(stored.map((s) => mediaBucket().delete(s).catch(() => undefined)));
      if (failure) {
        await cleanup();
        return reject(failure);
      }
      if (!stored.length) return reject(ApiError.badRequest('Choose at least one file first.'));
      try {
        if (fields.related.length) {
          const related = (await MediaFile.find({ _id: { $in: fields.related } }, { _id: 1 }).lean()).map((d) => d._id);
          await MediaFile.updateMany({ _id: { $in: stored } }, { $set: { 'metadata.related': related } });
        }
        const docs = await MediaFile.find({ _id: { $in: stored } }).sort({ uploadDate: -1 }).lean();
        resolve({ items: docs.map(toMediaDto) });
      } catch (err) {
        await cleanup();
        reject(err);
      }
    });

    req.pipe(bb);
  });
}
