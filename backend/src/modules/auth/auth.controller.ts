import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import * as auth from './auth.service.js';

export const REFRESH_COOKIE = 'rz_rt';

const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'strict',
  path: '/api/auth',
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
});

function sendSession(res: Response, s: { user: unknown; accessToken: string; refreshToken: string }) {
  res.cookie(REFRESH_COOKIE, s.refreshToken, cookieOptions());
  res.json({ user: s.user, accessToken: s.accessToken });
}

export async function login(req: Request, res: Response) {
  sendSession(res, await auth.login(req.body.email, req.body.password));
}

export async function refresh(req: Request, res: Response) {
  const token = (req.cookies as Record<string, string | undefined>)[REFRESH_COOKIE] ?? '';
  try {
    sendSession(res, await auth.refresh(token));
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
    throw err;
  }
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json({ user: await auth.getMe(req.user!.id) });
}

export async function updateMe(req: Request, res: Response) {
  res.json({ user: await auth.updateProfile(req.user!.id, req.body) });
}

export async function changePassword(req: Request, res: Response) {
  sendSession(res, await auth.changePassword(req.user!.id, req.body.currentPassword, req.body.newPassword));
}

export async function stats(req: Request, res: Response) {
  res.json(await auth.myStats(req.user!.id));
}
