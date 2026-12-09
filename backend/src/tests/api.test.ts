import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-access-secret-test-access-secret-0001';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh-secret-test-refresh-secret-01';
process.env.JWT_FILE_SECRET ??= 'test-file-secret-test-file-secret-test-0001';
process.env.ANTHROPIC_API_KEY = '';
process.env.ADMIN_NAME = 'Env Admin';
process.env.ADMIN_EMAIL = 'env.admin@test.io';
process.env.ADMIN_PASSWORD = 'EnvAdmin12345';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { Template } = await import('../models/Template.js');
const { TemplateTrash } = await import('../models/TemplateTrash.js');
const { hashPassword } = await import('../modules/auth/auth.service.js');
const { ensureAdmin } = await import('../config/bootstrap.js');

let mongo: MongoMemoryServer;
const app = createApp();
let adminToken = '';
let agentToken = '';

const validTemplate = {
  title: 'Login help',
  keywords: ['login', 'password'],
  module: 'Accounts',
  severity: 'High',
  type: 'text',
  customerReply: 'Hi {customer}, please reset your password.',
  debugNotes: 'Check the auth logs for the user ID.',
};

async function signIn(email: string, password: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.accessToken as string;
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await User.create([
    { name: 'Admin', email: 'admin@test.io', passwordHash: await hashPassword('Admin12345!'), role: 'admin' },
    { name: 'Agent', email: 'agent@test.io', passwordHash: await hashPassword('Agent12345!'), role: 'agent' },
  ]);
  adminToken = await signIn('admin@test.io', 'Admin12345!');
  agentToken = await signIn('agent@test.io', 'Agent12345!');
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('auth', () => {
  it('rejects bad credentials and unauthenticated calls', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: 'admin@test.io', password: 'nope' })).status).toBe(401);
    expect((await request(app).get('/api/templates')).status).toBe(401);
  });

  it('sets an httpOnly refresh cookie that can be exchanged for a new token', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'agent@test.io', password: 'Agent12345!' });
    const cookie = login.headers['set-cookie'] as unknown as string[];
    expect(String(cookie)).toContain('HttpOnly');
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it('only lets admins manage users', async () => {
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${agentToken}`)).status).toBe(403);
    expect((await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`)).status).toBe(200);
  });
});

describe('templates', () => {
  it('validates required fields; the debug part and voice type are not accepted as before', async () => {
    const auth = { Authorization: `Bearer ${agentToken}` };
    expect((await request(app).post('/api/templates').set(auth).send({ ...validTemplate, customerReply: '' })).status).toBe(400);
    const noType: Partial<typeof validTemplate> = { ...validTemplate };
    delete noType.type;
    expect((await request(app).post('/api/templates').set(auth).send(noType)).status).toBe(400);
    expect((await request(app).post('/api/templates').set(auth).send({ ...validTemplate, type: 'voice' })).status).toBe(400);
    // "Problem? Let's Debug!" is optional.
    const ok = await request(app).post('/api/templates').set(auth).send({ ...validTemplate, title: 'No debug', debugNotes: '' });
    expect(ok.status).toBe(201);
    expect(ok.body.template.debugNotes).toBe('');
    await Template.deleteOne({ _id: ok.body.template.id });
  });

  it('creates, stars, filters, deletes and restores', async () => {
    const auth = { Authorization: `Bearer ${agentToken}` };
    const created = await request(app).post('/api/templates').set(auth).send(validTemplate);
    expect(created.status).toBe(201);
    const id = created.body.template.id as string;

    expect((await request(app).post(`/api/templates/${id}/star`).set(auth)).body.starred).toBe(true);

    const list = await request(app).get('/api/templates').query({ module: 'accounts', starred: 'true' }).set(auth);
    expect(list.body.total).toBe(1);

    const summary = await request(app).get('/api/templates/summary').set(auth);
    expect(summary.body.stats.starred).toBe(1);
    expect(summary.body.coverage[0]).toMatchObject({ module: 'Accounts', gap: false });

    expect((await request(app).delete(`/api/templates/${id}`).set(auth)).body.deleted).toBe(1);
    expect((await request(app).get('/api/templates').set(auth)).body.total).toBe(0);
    // Really gone from the templates collection; only the short-lived undo copy remains.
    expect(await Template.countDocuments({ _id: id })).toBe(0);
    expect(await TemplateTrash.countDocuments({ templateId: id })).toBe(1);

    expect((await request(app).post('/api/templates/restore').set(auth).send({ ids: [id] })).body.restored).toBe(1);
    const back = await Template.findById(id).lean();
    expect(back?.title).toBe('Login help');
    expect(back?.starredBy.length).toBe(1);
    expect(await TemplateTrash.countDocuments({ templateId: id })).toBe(0);
    // A second undo has nothing left to restore.
    expect((await request(app).post('/api/templates/restore').set(auth).send({ ids: [id] })).status).toBe(404);
  });

  it('does not restore once the undo window has passed', async () => {
    const auth = { Authorization: `Bearer ${agentToken}` };
    const id = (await request(app).post('/api/templates').set(auth).send({ ...validTemplate, title: 'Expiring' })).body.template.id;
    await request(app).delete(`/api/templates/${id}`).set(auth);
    await TemplateTrash.updateMany({ templateId: id }, { expireAt: new Date(Date.now() - 1000) });
    expect((await request(app).post('/api/templates/restore').set(auth).send({ ids: [id] })).status).toBe(404);
    expect(await Template.countDocuments({ _id: id })).toBe(0);
  });

  it('stops agents deleting templates they did not create', async () => {
    const own = await request(app).post('/api/templates').set('Authorization', `Bearer ${adminToken}`).send(validTemplate);
    const res = await request(app).delete(`/api/templates/${own.body.template.id}`).set('Authorization', `Bearer ${agentToken}`);
    expect(res.status).toBe(403);
  });

  it('imports with de-duplication (admin only)', async () => {
    const items = [{ title: 'Refund', keywords: 'refund;invoice', no_problem: 'Hi, refunds take 5 days.' }];
    expect((await request(app).post('/api/templates/import').set('Authorization', `Bearer ${agentToken}`).send({ items })).status).toBe(403);
    const first = await request(app).post('/api/templates/import').set('Authorization', `Bearer ${adminToken}`).send({ items });
    expect(first.body).toMatchObject({ imported: 1, duplicates: 0 });
    const again = await request(app).post('/api/templates/import').set('Authorization', `Bearer ${adminToken}`).send({ items });
    expect(again.body).toMatchObject({ imported: 0, duplicates: 1 });
  });

  it('applies per-user permissions immediately and lets admins reset them', async () => {
    const admin = { Authorization: `Bearer ${adminToken}` };
    const agent = { Authorization: `Bearer ${agentToken}` };
    const agentUser = (await request(app).get('/api/auth/me').set(agent)).body.user;
    expect(agentUser.permissions).toContain('templates.create');
    expect(agentUser.customPermissions).toBe(false);

    // Take away "Create templates" and grant "Import templates".
    const custom = agentUser.permissions.filter((p: string) => p !== 'templates.create').concat('templates.import');
    const upd = await request(app).patch(`/api/users/${agentUser.id}`).set(admin).send({ permissions: custom });
    expect(upd.status).toBe(200);
    expect(upd.body.user.customPermissions).toBe(true);

    // Same access token, new rules: the server reads permissions from the database.
    expect((await request(app).post('/api/templates').set(agent).send(validTemplate)).status).toBe(403);
    const imp = await request(app).post('/api/templates/import').set(agent).send({ items: [{ title: 'Perm test', no_problem: 'Hello from import' }] });
    expect(imp.status).toBe(201);

    // Back to role defaults.
    await request(app).patch(`/api/users/${agentUser.id}`).set(admin).send({ permissions: null });
    expect((await request(app).post('/api/templates').set(agent).send(validTemplate)).status).toBe(201);
    expect((await request(app).post('/api/templates/import').set(agent).send({ items: [{ title: 'x', no_problem: 'y' }] })).status).toBe(403);
  });

  it('refuses custom permissions on admins and exposes the catalog only to admins', async () => {
    const adminUser = (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`)).body.user;
    const res = await request(app).patch(`/api/users/${adminUser.id}`).set('Authorization', `Bearer ${adminToken}`).send({ permissions: [] });
    expect(res.status).toBe(400);
    const cat = await request(app).get('/api/users/access-catalog').set('Authorization', `Bearer ${adminToken}`);
    expect(cat.body.permissions.length).toBeGreaterThan(5);
    expect((await request(app).get('/api/users/access-catalog').set('Authorization', `Bearer ${agentToken}`)).status).toBe(403);
  });

  it('matches a customer message locally', async () => {
    const res = await request(app)
      .post('/api/match/suggest')
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ message: 'I forgot my password and cannot login. Regards, Priya' });
    expect(res.status).toBe(200);
    expect(res.body.matches[0].template.title).toBe('Login help');
    expect(res.body.customerName).toBe('Priya');
  });
});

describe('learning hub files', () => {
  const upload = (token: string, name: string, content: string) =>
    request(app)
      .post('/api/media')
      .set('Authorization', `Bearer ${token}`)
      .field('kind', 'doc')
      .field('module', 'FIS')
      .attach('files', Buffer.from(content), { filename: name, contentType: 'text/plain' });

  it('stores one record per upload, accepts identical files and any type, and deletes file + chunks together', async () => {
    const db = mongoose.connection.db!;
    const first = await upload(agentToken, 'guide.txt', 'Step 1: open the report');
    expect(first.status).toBe(201);
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0]).toMatchObject({ title: 'guide', module: 'FIS', kind: 'doc', uploadedByName: 'Agent' });
    const id = first.body.items[0].id as string;
    expect(await db.collection('media.files').countDocuments()).toBe(1);
    expect(await db.collection('media.chunks').countDocuments()).toBe(1);

    // The same file again is stored again: no duplicate check.
    const again = await upload(agentToken, 'guide.txt', 'Step 1: open the report');
    expect(again.status).toBe(201);
    expect(again.body.items).toHaveLength(1);
    const againId = again.body.items[0].id as string;

    // Any file type is accepted, for videos and documents alike.
    const odd = await request(app)
      .post('/api/media')
      .set('Authorization', `Bearer ${agentToken}`)
      .field('kind', 'video')
      .field('module', 'FIS')
      .attach('files', Buffer.from('raw capture'), { filename: 'capture.xyz', contentType: 'application/octet-stream' });
    expect(odd.status).toBe(201);
    const oddId = odd.body.items[0].id as string;

    // A name chosen at upload is used, and the file can be renamed later; the extension is kept.
    const named = await request(app)
      .post('/api/media')
      .set('Authorization', `Bearer ${agentToken}`)
      .field('kind', 'doc')
      .field('module', 'FIS')
      .field('title', 'Month end checklist')
      .attach('files', Buffer.from('checklist'), { filename: 'scan_0001.pdf', contentType: 'application/pdf' });
    expect(named.status).toBe(201);
    expect(named.body.items[0]).toMatchObject({ title: 'Month end checklist', filename: 'Month end checklist.pdf' });
    const namedId = named.body.items[0].id as string;
    const renamed = await request(app).patch(`/api/media/${namedId}`).set('Authorization', `Bearer ${agentToken}`).send({ title: 'Year end checklist' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.item).toMatchObject({ title: 'Year end checklist', filename: 'Year end checklist.pdf' });
    expect((await request(app).patch(`/api/media/${namedId}`).set('Authorization', `Bearer ${agentToken}`).send({ title: ' ' })).status).toBe(400);
    await request(app).delete(`/api/media/${namedId}`).set('Authorization', `Bearer ${agentToken}`);
    expect(await db.collection('media.files').countDocuments()).toBe(3);

    const list = await request(app).get('/api/media').set('Authorization', `Bearer ${agentToken}`);
    expect(list.body.items.map((i: { id: string }) => i.id).sort()).toEqual([id, againId, oddId].sort());
    for (const extra of [againId, oddId]) await request(app).delete(`/api/media/${extra}`).set('Authorization', `Bearer ${agentToken}`);

    // A module added with a file is offered in the template forms too.
    const summary = await request(app).get('/api/templates/summary').set('Authorization', `Bearer ${agentToken}`);
    expect(summary.body.moduleOptions.map((m: { name: string }) => m.name)).toContain('FIS');

    expect((await request(app).delete(`/api/media/${id}`).set('Authorization', `Bearer ${agentToken}`)).status).toBe(204);
    expect(await db.collection('media.files').countDocuments()).toBe(0);
    expect(await db.collection('media.chunks').countDocuments()).toBe(0);
  });

  it('never lets support users download or delete', async () => {
    const admin = { Authorization: `Bearer ${adminToken}` };
    const made = await request(app)
      .post('/api/users')
      .set(admin)
      .send({ name: 'Sam Support', email: 'support@test.io', password: 'Support12345', role: 'support' });
    expect(made.status).toBe(201);
    expect(made.body.user.permissions).not.toContain('media.download');
    expect(made.body.user.permissions).not.toContain('templates.export');

    // An admin cannot grant them download or delete.
    const bad = await request(app).patch(`/api/users/${made.body.user.id}`).set(admin).send({ permissions: ['media.download'] });
    expect(bad.status).toBe(400);

    const support = { Authorization: `Bearer ${await signIn('support@test.io', 'Support12345')}` };
    const file = await upload(adminToken, 'support-guide.txt', 'Support guide content');
    const fid = file.body.items[0].id as string;

    const access = await request(app).post(`/api/media/${fid}/access`).set(support);
    expect(access.status).toBe(200);
    expect(access.body.downloadUrl).toBeNull();
    expect((await request(app).get(access.body.url)).status).toBe(200);
    expect((await request(app).get(`${access.body.url}&download=1`)).status).toBe(403);

    expect((await request(app).delete(`/api/media/${fid}`).set(support)).status).toBe(403);
    const t = await request(app).post('/api/templates').set(support).send({ ...validTemplate, title: 'By support' });
    expect(t.status).toBe(201);
    expect((await request(app).delete(`/api/templates/${t.body.template.id}`).set(support)).status).toBe(403);
    expect((await request(app).get('/api/templates/export').query({ ids: t.body.template.id }).set(support)).status).toBe(403);

    await request(app).delete(`/api/media/${fid}`).set(admin);
  });
});

// Runs last: it removes the admins the other tests sign in with.
describe('admin bootstrap from .env', () => {
  it('does nothing while an active admin exists', async () => {
    await ensureAdmin();
    expect(await User.exists({ email: 'env.admin@test.io' })).toBeNull();
  });

  it('creates the ADMIN_* account when there is no admin, and it can sign in', async () => {
    await User.deleteMany({ role: 'admin' });
    await ensureAdmin();
    const u = await User.findOne({ email: 'env.admin@test.io' });
    expect(u?.role).toBe('admin');
    expect(u?.name).toBe('Env Admin');
    await signIn('env.admin@test.io', 'EnvAdmin12345');
  });

  it('promotes an existing account with that email instead of creating a duplicate', async () => {
    await User.deleteMany({ role: 'admin' });
    await User.create({ name: 'Was Agent', email: 'env.admin@test.io', passwordHash: await hashPassword('Agent12345!'), role: 'agent' });
    await ensureAdmin();
    const all = await User.find({ email: 'env.admin@test.io' });
    expect(all.length).toBe(1);
    expect(all[0]?.role).toBe('admin');
    await signIn('env.admin@test.io', 'Agent12345!'); // password is left unchanged
  });
});
