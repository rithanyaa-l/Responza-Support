import { Schema, model } from 'mongoose';

/** How long a deleted template can be brought back with "Undo". */
export const UNDO_WINDOW_MS = 10 * 60 * 1000;

/**
 * Short-lived copy of a deleted template, kept only so "Undo" works.
 * The template itself is removed from the templates collection immediately;
 * MongoDB removes this copy automatically once `expireAt` has passed.
 */
const trashSchema = new Schema({
  templateId: { type: Schema.Types.ObjectId, required: true },
  ownerId: { type: Schema.Types.ObjectId },
  deletedById: { type: Schema.Types.ObjectId, required: true },
  /** The raw template document, re-inserted as-is on Undo. */
  doc: { type: Schema.Types.Mixed, required: true },
  expireAt: { type: Date, required: true },
});

trashSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });
trashSchema.index({ templateId: 1 });

export const TemplateTrash = model('TemplateTrash', trashSchema);
