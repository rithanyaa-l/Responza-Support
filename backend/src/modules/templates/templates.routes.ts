import { Router } from 'express';
import type { z } from 'zod';
import { need, requireAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { idParams } from '../../utils/objectId.js';
import { exportQuery, idsBody, importBody, listQuery, templateBody, type ListQuery } from './templates.schemas.js';
import * as svc from './templates.service.js';

export const templatesRouter = Router();
templatesRouter.use(requireAuth, requirePermission());

templatesRouter.get(
  '/',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    res.json(await svc.list(req.query as unknown as ListQuery, req.user!.id));
  }),
);

templatesRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    res.json(await svc.summary(req.user!.id));
  }),
);

templatesRouter.get(
  '/export',
  need('templates.export'),
  validate({ query: exportQuery }),
  asyncHandler(async (req, res) => {
    const { ids, format } = req.query as unknown as z.infer<typeof exportQuery>;
    const rows = await svc.exportMany(ids);
    const name = `support-templates-${new Date().toISOString().slice(0, 10)}.${format}`;
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    if (format === 'csv') res.type('text/csv; charset=utf-8').send(`\uFEFF${svc.toCsv(rows)}`); // BOM so Excel opens UTF-8 correctly
    else res.type('application/json').send(JSON.stringify(rows, null, 2));
  }),
);

templatesRouter.post(
  '/',
  need('templates.create'),
  validate({ body: templateBody }),
  asyncHandler(async (req, res) => {
    res.status(201).json({ template: await svc.create(req.body, req.user!) });
  }),
);

templatesRouter.post(
  '/import',
  need('templates.import'),
  validate({ body: importBody }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await svc.importMany(req.body.items, req.user!));
  }),
);

templatesRouter.post(
  '/bulk-delete',
  validate({ body: idsBody }),
  asyncHandler(async (req, res) => {
    res.json(await svc.remove(req.body.ids, req.user!));
  }),
);

/** Undo a delete (only within the undo window). */
templatesRouter.post(
  '/restore',
  validate({ body: idsBody }),
  asyncHandler(async (req, res) => {
    res.json(await svc.restore(req.body.ids, req.user!));
  }),
);

templatesRouter.get(
  '/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json({ template: await svc.get(req.params.id!, req.user!.id) });
  }),
);

templatesRouter.put(
  '/:id',
  need('templates.edit'),
  validate({ params: idParams, body: templateBody }),
  asyncHandler(async (req, res) => {
    res.json({ template: await svc.update(req.params.id!, req.body, req.user!) });
  }),
);

templatesRouter.delete(
  '/:id',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json(await svc.remove([req.params.id!], req.user!));
  }),
);

templatesRouter.post(
  '/:id/star',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json(await svc.toggleStar(req.params.id!, req.user!.id));
  }),
);

templatesRouter.post(
  '/:id/use',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json(await svc.recordUse(req.params.id!));
  }),
);
