import { Types, type PipelineStage } from 'mongoose';
import { MediaFile } from '../../models/MediaFile.js';
import { SEVERITIES, Template, toTemplateDto, type Severity, type TemplateDto } from '../../models/Template.js';
import type { Role } from '../../models/User.js';
import { TemplateTrash, UNDO_WINDOW_MS } from '../../models/TemplateTrash.js';
import { ApiError } from '../../utils/ApiError.js';
import type { ListQuery, TemplateInput } from './templates.schemas.js';
import { escapeRegex, joinBody, normalizeKeywords, splitBody } from './templateText.js';

const COLLATION = { locale: 'en', strength: 2 } as const;

interface Actor {
  id: string;
  name: string;
  role: Role;
  /** Effective permissions, loaded by requirePermission(). */
  permissions?: string[];
}

const oid = (id: string) => new Types.ObjectId(id);

/** Module filter: exact (case-insensitive) when the text names an existing module, otherwise "contains". */
async function moduleFilter(module: string) {
  if (module === '__none') return { module: '' };
  const exact = new RegExp(`^${escapeRegex(module)}$`, 'i');
  if (await Template.exists({ module: exact })) return { module: exact };
  return { module: new RegExp(escapeRegex(module), 'i') };
}

export async function list(q: ListQuery, userId: string) {
  const match: Record<string, unknown> = {};
  if (q.title) match.title = new RegExp(escapeRegex(q.title), 'i');
  if (q.module) Object.assign(match, await moduleFilter(q.module));
  if (q.keyword) match.keywords = { $elemMatch: { $regex: escapeRegex(q.keyword), $options: 'i' } };
  if (q.type !== 'all') match.type = q.type;
  if (q.starred) match.starredBy = oid(userId);

  const sortStage: Record<string, 1 | -1> = { _starred: -1 };
  if (q.sort === 'az') Object.assign(sortStage, { _titleSort: 1 });
  else if (q.sort === 'sev') Object.assign(sortStage, { _sev: -1 });
  else if (q.sort === 'use') Object.assign(sortStage, { usageCount: -1 });
  Object.assign(sortStage, { createdAt: -1, _id: -1 });

  const pipeline: PipelineStage[] = [
    { $match: match },
    {
      $addFields: {
        _starred: { $in: [oid(userId), '$starredBy'] },
        _titleSort: { $cond: [{ $eq: ['$title', ''] }, '~', '$title'] },
        _sev: { $indexOfArray: [SEVERITIES as unknown as string[], '$severity'] },
      },
    },
    { $sort: sortStage },
    {
      $facet: {
        items: [{ $skip: (q.page - 1) * q.limit }, { $limit: q.limit }],
        total: [{ $count: 'n' }],
      },
    },
  ];
  const [res] = await Template.aggregate<{ items: Parameters<typeof toTemplateDto>[0][]; total: { n: number }[] }>(
    pipeline,
  ).collation(COLLATION);
  return {
    items: (res?.items ?? []).map((t) => toTemplateDto(t, userId)),
    total: res?.total[0]?.n ?? 0,
    page: q.page,
    limit: q.limit,
  };
}

/** Counts, filter options and module coverage for the header, filters and coverage table. */
export async function summary(userId: string) {
  const [agg] = await Template.aggregate<{
    total: { n: number }[];
    starred: { n: number }[];
    modules: { _id: string; name: string; n: number; sev: string[] }[];
    keywords: { _id: string; name: string; n: number }[];
  }>([
    {
      $facet: {
        total: [{ $count: 'n' }],
        starred: [{ $match: { starredBy: oid(userId) } }, { $count: 'n' }],
        modules: [
          { $match: { module: { $ne: '' } } },
          { $group: { _id: { $toLower: '$module' }, name: { $first: '$module' }, n: { $sum: 1 }, sev: { $push: '$severity' } } },
        ],
        keywords: [
          { $unwind: '$keywords' },
          // Count each keyword once per template.
          { $group: { _id: { t: '$_id', k: { $toLower: '$keywords' } }, name: { $first: '$keywords' } } },
          { $group: { _id: '$_id.k', name: { $first: '$name' }, n: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  const modules = (agg?.modules ?? []).map((m) => ({ name: m.name, count: m.n })).sort(byName);
  const keywords = (agg?.keywords ?? []).map((k) => ({ name: k.name, count: k.n })).sort(byName);

  // Module names for the create/edit forms: template modules plus any module added in Videos or Documents.
  const mediaModules = (await MediaFile.distinct('metadata.module')) as string[];
  const known = new Set(modules.map((m) => m.name.toLowerCase()));
  const moduleOptions = [...modules];
  for (const raw of mediaModules) {
    const name = String(raw ?? '').trim();
    if (name && !known.has(name.toLowerCase())) {
      known.add(name.toLowerCase());
      moduleOptions.push({ name, count: 0 });
    }
  }
  moduleOptions.sort(byName);

  const coverage = (agg?.modules ?? [])
    .map((m) => {
      const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
      m.sev.forEach((s) => (counts[(s as Severity) ?? 'Medium'] += 1));
      return { module: m.name, counts, gap: !counts.High && !counts.Critical };
    })
    .sort((a, b) => Number(b.gap) - Number(a.gap) || a.module.localeCompare(b.module));

  const total = agg?.total[0]?.n ?? 0;
  return {
    stats: { templates: total, modules: modules.length, keywords: keywords.length, starred: agg?.starred[0]?.n ?? 0 },
    typeCounts: { all: total, text: total },
    modules,
    moduleOptions,
    keywords,
    coverage,
  };
}

async function findOrThrow(id: string) {
  const t = await Template.findById(id);
  if (!t) throw ApiError.notFound('Template not found');
  return t;
}

export async function get(id: string, userId: string) {
  return toTemplateDto(await findOrThrow(id), userId);
}

export async function create(input: TemplateInput, actor: Actor) {
  const t = await Template.create({
    ...input,
    ownerId: actor.id,
    ownerName: actor.name,
  });
  return toTemplateDto(t, actor.id);
}

export async function update(id: string, input: TemplateInput, actor: Actor) {
  const t = await findOrThrow(id);
  Object.assign(t, input, { updatedById: actor.id, updatedByName: actor.name });
  await t.save();
  return toTemplateDto(t, actor.id);
}

/** "Delete any" covers everything; "Delete own" only templates the user created. */
function assertCanDelete(owners: (Types.ObjectId | null | undefined)[], actor: Actor) {
  const perms = actor.permissions ?? [];
  if (perms.includes('templates.delete_any')) return;
  if (!perms.includes('templates.delete_own')) throw ApiError.forbidden("You don't have access to delete templates. Ask your admin.");
  if (owners.some((o) => String(o ?? '') !== actor.id)) {
    throw ApiError.forbidden('You can only delete templates you created. Ask an admin to delete the others.');
  }
}

/**
 * Deletes templates permanently from the templates collection. A copy is kept in the
 * trash for UNDO_WINDOW_MS so "Undo" works; MongoDB then removes it automatically.
 */
export async function remove(ids: string[], actor: Actor) {
  const docs = await Template.find({ _id: { $in: ids } }).lean();
  if (!docs.length) return { deleted: 0 };
  assertCanDelete(
    docs.map((d) => d.ownerId),
    actor,
  );
  const expireAt = new Date(Date.now() + UNDO_WINDOW_MS);
  await TemplateTrash.insertMany(
    docs.map((d) => ({ templateId: d._id, ownerId: d.ownerId, deletedById: actor.id, doc: d, expireAt })),
  );
  const r = await Template.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
  return { deleted: r.deletedCount };
}

/** Undo: puts templates deleted in the last few minutes back exactly as they were. */
export async function restore(ids: string[], actor: Actor) {
  const items = await TemplateTrash.find({ templateId: { $in: ids }, expireAt: { $gt: new Date() } }).lean();
  if (!items.length) throw ApiError.notFound('These templates can no longer be restored (the undo time has passed).');
  assertCanDelete(
    items.map((i) => i.ownerId),
    actor,
  );
  // Raw insert keeps the original _id and timestamps; skip any that already exist again.
  let restored = 0;
  for (const item of items) {
    try {
      await Template.collection.insertOne(item.doc as Record<string, unknown> & { _id: Types.ObjectId });
      restored++;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }
  }
  await TemplateTrash.deleteMany({ _id: { $in: items.map((i) => i._id) } });
  return { restored };
}

export async function toggleStar(id: string, userId: string) {
  const t = await findOrThrow(id);
  const starred = t.starredBy.some((u) => String(u) === userId);
  await Template.updateOne({ _id: id }, starred ? { $pull: { starredBy: oid(userId) } } : { $addToSet: { starredBy: oid(userId) } });
  return { starred: !starred };
}

export async function recordUse(id: string) {
  const t = await Template.findByIdAndUpdate(id, { $inc: { usageCount: 1 } }, { new: true });
  if (!t) throw ApiError.notFound('Template not found');
  return { usageCount: t.usageCount };
}

/* ---------- import / export ---------- */

const str = (v: unknown) => (v == null ? '' : String(v)).trim();
const pick = (o: Record<string, unknown>, ...keys: string[]) => {
  for (const k of keys) if (str(o[k])) return str(o[k]);
  return '';
};

export function normalizeImportRow(o: Record<string, unknown>) {
  let np = pick(o, 'no_problem', 'noProblem', 'customerReply', 'no problem', 'problem? no problem!');
  let dbg = pick(o, 'debug', 'debugNotes', 'lets_debug', 'letsDebug', 'lets debug', "let's debug", "problem? let's debug!", 'debug steps');
  const body = pick(o, 'body', 'text', 'template', 'answer');
  if (!np && !dbg && body) ({ np, dbg } = splitBody(body));
  const sev = pick(o, 'severity').toLowerCase();
  return {
    title: pick(o, 'title', 'name').slice(0, 200),
    keywords: normalizeKeywords(o.keywords ?? o.kw ?? o.tags ?? []),
    module: pick(o, 'module', 'module_name', 'module name').slice(0, 120),
    severity: SEVERITIES.find((s) => s.toLowerCase() === sev) ?? 'Medium',
    type: 'text' as const,
    customerReply: np.slice(0, 20_000),
    debugNotes: dbg.slice(0, 20_000),
  };
}

const dedupeKey = (t: { title: string; customerReply: string; debugNotes: string }) =>
  `${t.title}|${joinBody(t.customerReply, t.debugNotes)}`.toLowerCase().replace(/\s+/g, ' ').trim();

export async function importMany(rows: Record<string, unknown>[], actor: Actor) {
  const parsed = rows.map(normalizeImportRow).filter((t) => t.customerReply || t.debugNotes);
  if (!parsed.length) throw ApiError.badRequest('No valid templates found (a description is required)');

  const existing = await Template.find({}, { title: 1, customerReply: 1, debugNotes: 1 }).lean();
  const seen = new Set(existing.map((t) => dedupeKey({ title: t.title ?? '', customerReply: t.customerReply ?? '', debugNotes: t.debugNotes ?? '' })));
  const fresh = parsed.filter((t) => {
    const k = dedupeKey(t);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const created = fresh.length
    ? await Template.insertMany(fresh.map((t) => ({ ...t, ownerId: actor.id, ownerName: actor.name })))
    : [];
  return { imported: created.length, duplicates: parsed.length - fresh.length, ids: created.map((t) => String(t._id)) };
}

export async function exportMany(ids: string[]) {
  const docs = await Template.find({ _id: { $in: ids } }).sort({ createdAt: -1 });
  return docs.map((t) => ({
    title: t.title,
    keywords: t.keywords,
    module: t.module,
    severity: t.severity,
    type: t.type,
    no_problem: t.customerReply,
    debug: t.debugNotes,
    owner: t.ownerName,
    updated: (t as unknown as { updatedAt?: Date }).updatedAt?.toISOString() ?? '',
  }));
}

export function toCsv(rows: Awaited<ReturnType<typeof exportMany>>) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['title', 'keywords', 'module', 'severity', 'type', 'no_problem', 'debug'];
  const lines = rows.map((r) => [r.title, r.keywords.join(';'), r.module, r.severity, r.type, r.no_problem, r.debug].map(q).join(','));
  return [head.join(','), ...lines].join('\r\n');
}

export type { TemplateDto };
