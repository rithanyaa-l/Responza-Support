import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Role } from '../models/User.js';

export interface AccessPayload {
  sub: string;
  name: string;
  role: Role;
}
export interface RefreshPayload {
  sub: string;
  ver: number;
}
export interface FilePayload {
  sub: string;
  mid: string;
  /** True when the user may download the file (not only view it). */
  dl?: boolean;
}

const ISSUER = 'responza';

export const signAccessToken = (p: AccessPayload) =>
  jwt.sign(p, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
    issuer: ISSUER,
    audience: 'access',
  });

export const signRefreshToken = (p: RefreshPayload) =>
  jwt.sign(p, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d`,
    issuer: ISSUER,
    audience: 'refresh',
  });

/** Short-lived token embedded in media URLs, because <video src> cannot send an Authorization header. */
export const signFileToken = (p: FilePayload) =>
  jwt.sign(p, env.JWT_FILE_SECRET, { expiresIn: '30m', issuer: ISSUER, audience: 'file' });

export const verifyAccessToken = (t: string) =>
  jwt.verify(t, env.JWT_ACCESS_SECRET, { issuer: ISSUER, audience: 'access' }) as AccessPayload;
export const verifyRefreshToken = (t: string) =>
  jwt.verify(t, env.JWT_REFRESH_SECRET, { issuer: ISSUER, audience: 'refresh' }) as RefreshPayload;
export const verifyFileToken = (t: string) =>
  jwt.verify(t, env.JWT_FILE_SECRET, { issuer: ISSUER, audience: 'file' }) as FilePayload;
