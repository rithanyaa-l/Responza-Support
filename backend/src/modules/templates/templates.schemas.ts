import { z } from 'zod';
import { SEVERITIES, TEMPLATE_TYPES } from '../../models/Template.js';
import { objectId } from '../../utils/objectId.js';
import { normalizeKeywords } from './templateText.js';

const keywords = z
  .array(z.string())
  .transform(normalizeKeywords)
  .refine((k) => k.length > 0, 'Add at least one keyword');

export const templateBody = z.object({
  title: z.string().trim().max(200).default(''),
  keywords,
  module: z.string().trim().min(1, 'Module name is required').max(120),
  severity: z.enum(SEVERITIES),
  type: z.enum(TEMPLATE_TYPES),
  customerReply: z.string().trim().min(1, 'Problem? No Problem! is required').max(20_000),
  /** "Problem? Let's Debug!" is optional. */
  debugNotes: z.string().trim().max(20_000).default(''),
});
export type TemplateInput = z.infer<typeof templateBody>;

const bool = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

export const listQuery = z.object({
  title: z.string().trim().max(200).optional(),
  module: z.string().trim().max(120).optional(),
  keyword: z.string().trim().max(80).optional(),
  type: z.enum(['all', ...TEMPLATE_TYPES]).default('all'),
  starred: bool.default(false),
  sort: z.enum(['new', 'az', 'sev', 'use']).default('new'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(500),
});
export type ListQuery = z.infer<typeof listQuery>;

export const idsBody = z.object({ ids: z.array(objectId).min(1).max(1000) });

export const exportQuery = z.object({
  ids: z
    .string()
    .transform((s) => s.split(',').filter(Boolean))
    .pipe(z.array(objectId).min(1).max(1000)),
  format: z.enum(['json', 'csv']).default('json'),
});

/** Import rows are loose on purpose: older exports and hand-made CSVs use several column names. */
export const importBody = z.object({
  items: z.array(z.record(z.string(), z.unknown())).min(1).max(2000),
});
