import { createHash } from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { has, need, requireAuth, requirePermission } from '../../middleware/auth.js';
import { aiLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { AiFeedback } from '../../models/AiFeedback.js';
import { Template, toTemplateDto } from '../../models/Template.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { objectId } from '../../utils/objectId.js';
import { suggestReply } from './ai.service.js';
import { customerNameOf, matchLevel, moduleOf, rankTemplates } from './matcher.js';

const suggestBody = z.object({
  message: z.string().max(10_000).default(''),
  ocrText: z.string().max(5_000).default(''),
});

const aiBody = z.object({
  message: z.string().max(10_000).default(''),
  ocrText: z.string().max(5_000).default(''),
  ticket: z.string().trim().max(40).default(''),
  // JPEG, already resized in the browser to at most 1568px on the long side.
  imageBase64: z
    .string()
    .max(8_000_000)
    .regex(/^[A-Za-z0-9+/=]*$/, 'Invalid image data')
    .optional(),
});

const feedbackBody = z.object({
  suggestionId: z.string().min(8).max(80),
  templateId: objectId.optional(),
  vote: z.enum(['up', 'down']),
  reason: z.enum(['Wrong template', 'Wrong tone', 'Missing details', 'Other']).optional(),
  confidence: z.number().min(0).max(100).default(0),
});

async function allTemplates() {
  const docs = await Template.find().sort({ createdAt: -1 }).lean();
  return docs.map((d) => toTemplateDto(d));
}

async function feedbackStats(templateId: string) {
  if (!Types.ObjectId.isValid(templateId)) return { up: 0, down: 0 };
  const rows = await AiFeedback.aggregate<{ _id: string; n: number }>([
    { $match: { templateId: new Types.ObjectId(templateId) } },
    { $group: { _id: '$vote', n: { $sum: 1 } } },
  ]);
  return { up: rows.find((r) => r._id === 'up')?.n ?? 0, down: rows.find((r) => r._id === 'down')?.n ?? 0 };
}

export const matchRouter = Router();
matchRouter.use(requireAuth, requirePermission());

/** AI is available when the server has a key and this user has the "Use AI suggestions" permission. */
matchRouter.get('/ai/status', (req, res) => {
  res.json({ enabled: env.aiEnabled && has(req, 'ai.use'), configured: env.aiEnabled });
});

/** Fast local match used while the agent types. */
matchRouter.post(
  '/suggest',
  validate({ body: suggestBody }),
  asyncHandler(async (req, res) => {
    const { message, ocrText } = req.body as z.infer<typeof suggestBody>;
    const text = `${message} ${ocrText}`.trim();
    const templates = await allTemplates();
    const ranked = text ? rankTemplates(templates, text) : [];
    const detectedModules = [...new Set(ranked.filter((r) => r.moduleHit).map((r) => r.template.module.trim()))];
    res.json({
      matches: ranked.map((r) => ({ template: r.template, score: r.score, hits: r.hits, moduleHit: r.moduleHit, level: matchLevel(r.score) })),
      detectedModules,
      guessedModule: message.trim() ? moduleOf(message) : 'the affected feature',
      customerName: customerNameOf(message),
      // A template with no keywords acts as the general fallback reply.
      fallback: templates.find((t) => !t.keywords.length) ?? null,
    });
  }),
);

/** AI pick + written reply. Only the best locally ranked templates are sent, so large libraries stay within limits. */
matchRouter.post(
  '/ai',
  need('ai.use'),
  aiLimiter,
  validate({ body: aiBody }),
  asyncHandler(async (req, res) => {
    const { message, ocrText, ticket, imageBase64 } = req.body as z.infer<typeof aiBody>;
    const all = await allTemplates();
    const text = `${message} ${ocrText}`.trim();
    const ranked = text ? rankTemplates(all, text, env.AI_MAX_TEMPLATES).map((r) => r.template) : [];
    const chosen = new Set(ranked.map((t) => t.id));
    const topUp = [...all].sort((a, b) => b.usageCount - a.usageCount).filter((t) => !chosen.has(t.id));
    const context = [...ranked, ...topUp].slice(0, env.AI_MAX_TEMPLATES);

    const data = await suggestReply({
      message: message.trim(),
      imageBase64: imageBase64 || undefined,
      agentName: req.user!.name,
      ticket,
      templates: context.map((t) => ({
        id: t.id,
        title: t.title,
        module: t.module,
        severity: t.severity,
        type: t.type,
        keywords: t.keywords.slice(0, 12),
        no_problem: t.customerReply.slice(0, 1500),
        debug: t.debugNotes.slice(0, 1500),
      })),
    });

    const byId = new Map(all.map((t) => [t.id, t]));
    const suggestionId = createHash('sha256').update(`${message}|${imageBase64 ?? ''}`).digest('base64url').slice(0, 32);
    res.json({
      suggestionId,
      data,
      bestTemplate: byId.get(data.best_template_id) ?? null,
      alternatives: data.alternatives.map((a) => ({ template: byId.get(a.id)!, confidence: a.confidence })),
      feedback: data.best_template_id ? await feedbackStats(data.best_template_id) : { up: 0, down: 0 },
    });
  }),
);

matchRouter.post(
  '/feedback',
  validate({ body: feedbackBody }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof feedbackBody>;
    await AiFeedback.findOneAndUpdate(
      { userId: req.user!.id, messageHash: b.suggestionId },
      { templateId: b.templateId, vote: b.vote, reason: b.reason ?? '', confidence: b.confidence },
      { upsert: true, setDefaultsOnInsert: true },
    );
    res.json({ feedback: b.templateId ? await feedbackStats(b.templateId) : { up: 0, down: 0 } });
  }),
);
