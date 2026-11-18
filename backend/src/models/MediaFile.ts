import { Schema, model, type Types } from 'mongoose';

export const MEDIA_KINDS = ['video', 'doc'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/**
 * One record per uploaded file: GridFS's own file document in `media.files`
 * (the bytes live in `media.chunks`). The app's details are kept in `metadata`,
 * so each upload is described in exactly one place.
 */
const mediaFileSchema = new Schema(
  {
    filename: { type: String, required: true },
    length: { type: Number, required: true },
    chunkSize: { type: Number },
    uploadDate: { type: Date, required: true },
    metadata: {
      kind: { type: String, enum: MEDIA_KINDS, required: true },
      title: { type: String, required: true, trim: true, maxlength: 200 },
      module: { type: String, required: true, trim: true, maxlength: 80 },
      mime: { type: String, required: true },
      related: { type: [Schema.Types.ObjectId], default: [] },
      uploadedById: { type: Schema.Types.ObjectId, ref: 'User' },
      uploadedByName: { type: String, default: '' },
      /** SHA-256 of the content, used to refuse uploading the same file twice. */
      sha256: { type: String },
    },
  },
  { collection: 'media.files', versionKey: false },
);

// GridFS's own lookup index (the driver creates it too; declared here so index sync keeps it).
mediaFileSchema.index({ filename: 1, uploadDate: 1 });
mediaFileSchema.index({ 'metadata.kind': 1, uploadDate: -1 });
mediaFileSchema.index({ 'metadata.module': 1 });
mediaFileSchema.index({ 'metadata.kind': 1, 'metadata.sha256': 1 });

export const MediaFile = model('MediaFile', mediaFileSchema);

interface MediaFileLike {
  _id: Types.ObjectId;
  filename: string;
  length: number;
  uploadDate: Date;
  metadata?: {
    kind?: string;
    title?: string;
    module?: string;
    mime?: string;
    related?: Types.ObjectId[];
    uploadedById?: Types.ObjectId | null;
    uploadedByName?: string;
  } | null;
}

export function toMediaDto(f: MediaFileLike) {
  const m = f.metadata ?? {};
  return {
    id: String(f._id),
    kind: (m.kind ?? 'doc') as MediaKind,
    title: m.title ?? f.filename,
    module: m.module ?? '',
    filename: f.filename,
    mime: m.mime ?? 'application/octet-stream',
    size: f.length,
    related: (m.related ?? []).map(String),
    uploadedById: m.uploadedById ? String(m.uploadedById) : null,
    uploadedByName: m.uploadedByName ?? '',
    createdAt: f.uploadDate,
  };
}
export type MediaDto = ReturnType<typeof toMediaDto>;
