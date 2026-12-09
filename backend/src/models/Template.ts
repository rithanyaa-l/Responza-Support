import { Schema, Types, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
/** Voice templates were removed; existing ones are converted to text on startup (see bootstrap). */
export const TEMPLATE_TYPES = ['text'] as const;
export type Severity = (typeof SEVERITIES)[number];
export type TemplateType = (typeof TEMPLATE_TYPES)[number];

const templateSchema = new Schema(
  {
    title: { type: String, trim: true, maxlength: 200, default: '' },
    keywords: { type: [String], default: [] },
    module: { type: String, trim: true, maxlength: 120, default: '' },
    severity: { type: String, enum: SEVERITIES, default: 'Medium' },
    type: { type: String, enum: TEMPLATE_TYPES, default: 'text' },
    /** "Problem? No Problem!" – the reply that is sent to the customer. */
    customerReply: { type: String, default: '', maxlength: 20_000 },
    /** "Problem? Let's Debug!" – internal notes for the tech team, never sent to the customer. */
    debugNotes: { type: String, default: '', maxlength: 20_000 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
    ownerName: { type: String, default: '' },
    updatedById: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedByName: { type: String, default: '' },
    usageCount: { type: Number, default: 0, min: 0 },
    starredBy: { type: [Schema.Types.ObjectId], default: [], ref: 'User' },
  },
  { timestamps: true },
);

templateSchema.index({ createdAt: -1 });
templateSchema.index({ module: 1 });
templateSchema.index({ title: 'text', keywords: 'text', module: 'text', customerReply: 'text' });

export type TemplateAttrs = InferSchemaType<typeof templateSchema>;
export type TemplateDoc = HydratedDocument<TemplateAttrs>;
export const Template = model('Template', templateSchema);

/** Accepts hydrated documents, lean results and aggregation rows. */
export function toTemplateDto(t: object, userId?: string) {
  const o = t as TemplateAttrs & { _id: Types.ObjectId; createdAt?: Date; updatedAt?: Date };
  return {
    id: String(o._id),
    title: o.title ?? '',
    keywords: o.keywords ?? [],
    module: o.module ?? '',
    severity: o.severity as Severity,
    type: o.type as TemplateType,
    customerReply: o.customerReply ?? '',
    debugNotes: o.debugNotes ?? '',
    ownerId: o.ownerId ? String(o.ownerId) : null,
    ownerName: o.ownerName ?? '',
    updatedByName: o.updatedByName ?? '',
    usageCount: o.usageCount ?? 0,
    starred: userId ? (o.starredBy ?? []).some((id) => String(id) === userId) : false,
    createdAt: o.createdAt ?? null,
    updatedAt: o.updatedAt ?? null,
  };
}
export type TemplateDto = ReturnType<typeof toTemplateDto>;
